require('dotenv').config({ path: require('path').resolve(__dirname, '../../backend/.env') });
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/taskflow_mfg'
});

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('Seeding departments...');

    const departments = [
      ['Production & Machining', 'PROD', 'CNC turning, grinding, assembly, and shop-floor execution'],
      ['Quality Assurance & Inspection', 'QA', 'In-process inspection, CMM, hardness testing, PDI & PPAP'],
      ['Design & NPD Engineering', 'NPD', 'CAD modeling, drawing release, PFC, and prototype validation'],
      ['Maintenance & Utilities', 'MAINT', 'Preventive maintenance, machine uptime, electrical & hydraulics'],
      ['Supply Chain & Stores', 'SCM', 'Raw material procurement, vendor follow-up, dispatch & inventory'],
      ['Administration & HR', 'ADMIN', 'Plant administration, compliance, safety & employee management']
    ];

    const deptIds = {};
    for (const [name, code, desc] of departments) {
      const res = await client.query(
        `INSERT INTO departments (name, code, description)
         VALUES ($1, $2, $3)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, code`,
        [name, code, desc]
      );
      deptIds[res.rows[0].code] = res.rows[0].id;
    }

    const defaultHash = await bcrypt.hash('Password@123', 10);

    // 1 Admin
    const adminRes = await client.query(
      `INSERT INTO users (employee_code, full_name, email, phone, password_hash, role, department_id, designation)
       VALUES ('EMP-001', 'Rajesh Kulkarni', 'admin@mfgcorp.com', '+919822000001', $1, 'Admin', $2, 'Plant Operations Director')
       ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
       RETURNING id`,
      [defaultHash, deptIds.ADMIN]
    );
    const adminId = adminRes.rows[0].id;

    // 5 Department Supervisors
    const supervisorSpecs = [
      ['EMP-002', 'Swapnil Deshmukh', 'supervisor.npd@mfgcorp.com', '+919822000002', 'NPD', 'Design & NPD Manager'],
      ['EMP-003', 'Vilas Patil', 'supervisor.prod@mfgcorp.com', '+919822000003', 'PROD', 'Production Supervisor'],
      ['EMP-004', 'Snehal Joshi', 'supervisor.qa@mfgcorp.com', '+919822000004', 'QA', 'Quality Assurance Lead'],
      ['EMP-005', 'Prakash Shinde', 'supervisor.maint@mfgcorp.com', '+919822000005', 'MAINT', 'Maintenance Supervisor'],
      ['EMP-006', 'Nitin Pawar', 'supervisor.scm@mfgcorp.com', '+919822000006', 'SCM', 'Supply Chain Lead']
    ];

    const supIds = {};
    for (const [code, name, email, phone, dCode, desig] of supervisorSpecs) {
      const r = await client.query(
        `INSERT INTO users (employee_code, full_name, email, phone, password_hash, role, department_id, supervisor_id, designation)
         VALUES ($1, $2, $3, $4, $5, 'Supervisor', $6, $7, $8)
         ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
         RETURNING id`,
        [code, name, email, phone, defaultHash, deptIds[dCode], adminId, desig]
      );
      supIds[dCode] = r.rows[0].id;
    }

    // 44 Employees (Total = 50 users across 5 operational departments)
    const empDistribution = [
      { dCode: 'PROD', count: 16, titles: ['CNC Operator', 'Grinding Specialist', 'Assembly Technician', 'Heat Treatment Operator'] },
      { dCode: 'QA', count: 8, titles: ['QA Inspector', 'CMM Engineer', 'Metallurgy Lab Tech', 'PDI Inspector'] },
      { dCode: 'NPD', count: 7, titles: ['Design Engineer', 'CAD Drafter', 'Tooling Engineer', 'Test Rig Engineer'] },
      { dCode: 'MAINT', count: 7, titles: ['Maintenance Technician', 'Electrical Engineer', 'Hydraulic Specialist'] },
      { dCode: 'SCM', count: 6, titles: ['Store Executive', 'Purchase Coordinator', 'Dispatch Planner'] }
    ];

    const firstNames = ['Onkar', 'Amit', 'Sagar', 'Priya', 'Rohan', 'Kiran', 'Pooja', 'Akash', 'Deepak', 'Neha', 'Ganesh', 'Mayur', 'Tushar', 'Vaishali', 'Sandeep', 'Komal', 'Vishal', 'Manish', 'Suraj', 'Pratik', 'Rutuja', 'Nikhil', 'Sachin', 'Tejas'];
    const lastNames = ['Bhosale', 'Jadhav', 'More', 'Gaikwad', 'Chavan', 'Kale', 'Sawant', 'Pawar', 'Kadam', 'Ghorpade', 'Patil', 'Mane', 'Salunkhe', 'Nikam', 'Desai', 'Rane'];

    const employeeRecords = [];
    let empNum = 7;
    for (const group of empDistribution) {
      for (let i = 0; i < group.count; i++) {
        const code = `EMP-${String(empNum).padStart(3, '0')}`;
        const fn = firstNames[(empNum - 7) % firstNames.length];
        const ln = lastNames[(empNum * 3) % lastNames.length];
        const fullName = `${fn} ${ln}`;
        const email = empNum === 7 ? 'employee@mfgcorp.com' : `emp${empNum}@mfgcorp.com`;
        const phone = `+91982200${String(empNum).padStart(4, '0')}`;
        const desig = group.titles[i % group.titles.length];

        const r = await client.query(
          `INSERT INTO users (employee_code, full_name, email, phone, password_hash, role, department_id, supervisor_id, designation)
           VALUES ($1, $2, $3, $4, $5, 'Employee', $6, $7, $8)
           ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
           RETURNING id, department_id, supervisor_id`,
          [code, fullName, email, phone, defaultHash, deptIds[group.dCode], supIds[group.dCode], desig]
        );
        employeeRecords.push({ id: r.rows[0].id, dCode: group.dCode, deptId: deptIds[group.dCode], supId: supIds[group.dCode] });
        empNum++;
      }
    }

    // Seed realistic manufacturing tasks across all workflow statuses
    const now = new Date();
    const dayMs = 86400000;
    const sampleTasks = [
      ['TSK-2026-0001', 'CNC Rough Turning Batch #402 - Agri Hub Shaft', 'Complete rough turning of 120 pcs 20MnCr5 shafts leaving 0.35mm grinding allowance.', 'PROD', 'High', 'In Progress', -1, 1, 'Daily'],
      ['TSK-2026-0002', 'Centerless Grinding Setup for RU40 Pins', 'Set up centerless grinder to Ø22.0 (0/-0.05) and verify Ra 0.4 finish on first 5 samples.', 'PROD', 'Critical', 'Submitted for Verification', -2, 0, 'None'],
      ['TSK-2026-0003', 'Daily CNC Coolant Concentration & Filter Check', 'Measure coolant refractometer reading (target 6-8%) across Bay 1 and Bay 2 machines.', 'PROD', 'Medium', 'Completed', -1, 0, 'Daily'],
      ['TSK-2026-0004', 'HV10 Surface Hardness & SHD 540 Case Depth Verification', 'Perform macro-Vickers HV10 check on 3 cut samples from induction hardening Lot #88.', 'QA', 'Critical', 'Pending', 0, 1, 'None'],
      ['TSK-2026-0005', 'CMM Runout & Concentricity Report for Housing Bore Ø70 H7', 'Verify 0.01 mm concentricity to Datum D and upload signed CMM inspection PDF.', 'QA', 'High', 'Submitted for Verification', -1, 0, 'None'],
      ['TSK-2026-0006', 'Weekly Calibration Audit of Bore Gauges & Micrometers', 'Check calibration stickers for all shop-floor micrometers and dial bore gauges.', 'QA', 'Medium', 'Completed', -5, -1, 'Weekly'],
      ['TSK-2026-0007', 'Release Ballooned Drawing & Technical Review Sheet for Part 405/F5165', 'Generate ballooned PDF and update SAP Technical Feasibility Review checksheet.', 'NPD', 'High', 'In Progress', -1, 2, 'None'],
      ['TSK-2026-0008', 'Update Housing & Pin Test Fixture CAD for Ø60 e7 Fit', 'Revise housing bore depth to 62.0 ±0.2 mm and align grease port at 31.0 mm.', 'NPD', 'Critical', 'Pending', -3, -1, 'None'],
      ['TSK-2026-0009', 'Monthly Endurance Rig Grease Sampling & Wear Log', 'Log 600-hour Calcium Sulphonate Grade 2 grease performance at 180 RPM.', 'NPD', 'Medium', 'On Hold', -2, 3, 'Monthly'],
      ['TSK-2026-0010', 'Hydraulic Power Pack Oil Pressure & Seal Inspection', 'Inspect main test rig hydraulic cylinder seals and top up ISO VG 46 oil.', 'MAINT', 'High', 'Pending', -2, -1, 'Weekly'],
      ['TSK-2026-0011', 'Preventive Lubrication of Mazak Spindle Bearings', 'Execute daily spindle chiller temperature and auto-lube reservoir check.', 'MAINT', 'Medium', 'Completed', 0, 1, 'Daily'],
      ['TSK-2026-0012', 'Verify MTC Chemistry for CuAl10Fe5Ni5 Bronze Hollow Bars', 'Confirm Ni 4.0-6.0% and Al 8.5-10.5% on supplier MTC before releasing to stores.', 'SCM', 'High', 'In Progress', -1, 1, 'None'],
      ['TSK-2026-0013', 'Dispatch Readiness & Packing Check for OEM Order #7741', 'Verify anti-rust VCI oil coating and box labels for 500 bushing assemblies.', 'SCM', 'Medium', 'Completed', -2, -1, 'None']
    ];

    for (let i = 0; i < sampleTasks.length; i++) {
      const [code, title, desc, dCode, priority, status, startOffset, dueOffset, rec] = sampleTasks[i];
      const deptEmps = employeeRecords.filter((e) => e.dCode === dCode);
      const assignee = deptEmps[i % deptEmps.length];
      const startDate = new Date(now.getTime() + startOffset * dayMs);
      const dueDate = new Date(now.getTime() + dueOffset * dayMs);
      const isOverdue = status !== 'Completed' && dueDate < now;
      const compDate = status === 'Completed' ? new Date(now.getTime() - 3600000) : null;

      const tRes = await client.query(
        `INSERT INTO tasks (
           task_code, title, description, assigned_to, supervisor_id, created_by,
           department_id, priority, status, start_date, due_date, completion_date,
           is_overdue, recurrence_type, recurrence_active
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (task_code) DO NOTHING
         RETURNING id`,
        [
          code, title, desc, assignee.id, assignee.supId, assignee.supId,
          assignee.deptId, priority, status, startDate, dueDate, compDate,
          isOverdue, rec, rec !== 'None'
        ]
      );

      if (tRes.rows.length > 0) {
        await client.query(
          `INSERT INTO task_activity (task_id, actor_id, action, new_value, details)
           VALUES ($1, $2, 'Task Created', $3, 'Initial seeded task')`,
          [tRes.rows[0].id, assignee.supId, status]
        );
      }
    }

    await client.query('COMMIT');
    console.log('Seed completed successfully! 50 users (1 Admin, 5 Supervisors, 44 Employees) and 13 sample tasks ready.');
    console.log('Default password for all sample accounts: Password@123');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
