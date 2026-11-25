'use strict';
// Shared job DTOs; public read adapter remains in the D01 test harness.
// Employer management reads are mounted separately; no legacy writes.
const iso=value=>value ? new Date(value).toISOString() : null;
function summary(row) {
  return {
    job_id:row.job_id, employer:{user_id:row.employer_id,display_name:row.display_name,logo_url:row.logo_url},
    category:{category_id:row.category_id,name:row.category_name}, title:row.title,work_time:row.work_time,
    salary_min:row.salary_min,salary_max:row.salary_max,salary_unit:row.salary_unit,currency:'VND',
    city:row.city,location_detail:row.location_detail,status:row.status,schedule_type:row.schedule_type,
    schedule_start_date:row.schedule_start_date,schedule_end_date:row.schedule_end_date,
    completed_at:iso(row.completed_at),cancelled_at:iso(row.cancelled_at),created_at:iso(row.created_at),updated_at:iso(row.updated_at),
    province_code:row.province_code,ward_code:row.ward_code,moderation_status:row.moderation_status,
  };
}
function detail(row) { return {...summary(row),description:row.description,schedule_mode:row.schedule_mode,time_slots:row.time_slots,cancel_reason:row.status==='CANCELLED'?row.cancel_reason:null}; }
function jobRepository(db) {
  return {
    async read() {
      // Repeatable snapshot for jobs+slots; callers own a single pg client/transaction.
      const {rows:jobs}=await db.query(`SELECT j.*,j.job_id::text,j.employer_id::text,j.category_id::text,
        j.schedule_start_date::text,j.schedule_end_date::text,e.display_name,e.logo_url,
        c.name AS category_name,u.role AS employer_role,u.account_status
        FROM job_posts j JOIN employer_profiles e ON e.user_id=j.employer_id
        JOIN users u ON u.user_id=j.employer_id JOIN job_categories c USING(category_id)
        ORDER BY j.created_at DESC,j.job_id DESC`);
      const {rows:slots}=await db.query(`SELECT job_id::text,job_slot_id::text,day_of_week,
        to_char(start_time,'HH24:MI') AS start_time,to_char(end_time,'HH24:MI') AS end_time,start_at,end_at
        FROM job_time_slots ORDER BY day_of_week,start_time,start_at,job_slot_id`);
      return jobs.map(job=>({...job,time_slots:slots.filter(s=>s.job_id===job.job_id).map(s=>job.schedule_type==='ONE_TIME'
        ? {job_slot_id:s.job_slot_id,start_at:iso(s.start_at),end_at:iso(s.end_at)}
        : {job_slot_id:s.job_slot_id,day_of_week:s.day_of_week,start_time:s.start_time,end_time:s.end_time})}));
    },
  };
}
function ownerSummary(row) {
  return {...summary(row),moderation_reason:row.moderation_reason,moderated_at:iso(row.moderated_at),moderated_by:row.moderated_by};
}
function employerJobRepository(db) {
  return {
    async list(owner,{status,moderation_status,page,size}) {
      // One statement gives items and total the same PostgreSQL snapshot.
      const {rows} = await db.query(`WITH filtered AS (
        SELECT j.*,j.schedule_start_date::text AS start_date_text,j.schedule_end_date::text AS end_date_text,
          e.display_name,CASE WHEN e.logo_storage_key IS NOT NULL THEN '/api/employers/' || e.user_id || '/logo' ELSE NULL END AS logo_url,
          c.name AS category_name
        FROM job_posts j JOIN employer_profiles e ON e.user_id=j.employer_id JOIN job_categories c USING(category_id)
        WHERE j.employer_id=$1 AND ($2::text IS NULL OR j.status=$2) AND ($3::text IS NULL OR j.moderation_status=$3)
      ) SELECT items.*,totals.total_elements FROM (SELECT count(*) AS total_elements FROM filtered) totals
        LEFT JOIN LATERAL (SELECT * FROM filtered ORDER BY created_at DESC,job_id DESC LIMIT $4 OFFSET $5) items ON true
        ORDER BY items.created_at DESC,items.job_id DESC`,[owner,status ?? null,moderation_status ?? null,size,(page-1)*size]);
      const total = Number(rows[0].total_elements);
      return {data:rows.filter(row=>row.job_id!==null).map(row=>ownerSummary({...row,schedule_start_date:row.start_date_text,schedule_end_date:row.end_date_text})),meta:{page,size,total_elements:total,total_pages:Math.ceil(total/size)}};
    },
    async lockProfile(owner) { return (await db.query('SELECT user_id FROM employer_profiles WHERE user_id=$1 FOR UPDATE',[owner])).rows[0]; },
    async lockLocation(province,ward) {
      return (await db.query(`SELECT p.name AS city FROM administrative_provinces p JOIN administrative_wards w USING(province_code)
        WHERE p.province_code=$1 AND w.ward_code=$2 AND p.is_active AND w.is_active FOR SHARE OF p,w`,[province,ward])).rows[0];
    },
  };
}
module.exports={jobRepository,summary,detail,ownerSummary,employerJobRepository};
