'use strict';
const {ApiError}=require('../middleware/errorHandler');
const {summary,detail}=require('../repositories/jobRepository');
const {eligibleForList,canReadPublicDetail}=require('./jobVisibility');
function jobService(repository) {
  return {
    async list(q) {
      // D07 will implement full query evaluation. Do not silently ignore filters.
      if (Object.keys(q).some(key=>!['page','size','status'].includes(key)))
        throw new ApiError(400,'INVALID_QUERY','Bộ lọc nâng cao chưa sẵn sàng trong bản kiểm thử nền.');
      const all=(await repository.read()).filter(job=>eligibleForList(job,q.status));
      return {data:all.slice((q.page-1)*q.size,q.page*q.size).map(summary),meta:{page:q.page,size:q.size,total_elements:all.length,total_pages:Math.ceil(all.length/q.size)}};
    },
    async detail(id) {
      const job=(await repository.read()).find(job=>job.job_id===id);
      if (!job || !canReadPublicDetail(job)) throw new ApiError(404,'JOB_NOT_FOUND','Không tìm thấy tin tuyển dụng.');
      return {data:detail(job)};
    },
  };
}
function employerJobService({db} = {}) {
  const {getPool} = require('../config/db');
  const {employerJobRepository} = require('../repositories/jobRepository');
  const {jobCategoryRepository} = require('../repositories/jobCategoryRepository');
  const {recheckAuthAfterLock} = require('./authService');
  const pool = () => db || getPool();
  return {
    async list(auth,query) { return employerJobRepository(pool()).list(auth.user_id,query); },
    async create(claims,input) {
      const client = await pool().connect();
      try {
        await client.query('BEGIN');
        const auth = await recheckAuthAfterLock(client,claims);
        if (auth.role!=='EMPLOYER') throw new ApiError(403,'ROLE_FORBIDDEN','Chỉ nhà tuyển dụng được tạo tin.');
        const repo = employerJobRepository(client);
        if (!await repo.lockProfile(auth.user_id)) throw new ApiError(500,'PROFILE_INCONSISTENT','Tài khoản chưa có hồ sơ nhà tuyển dụng.');
        const category = await jobCategoryRepository(client).lock(input.category_id);
        if (!category) throw new ApiError(400,'CATEGORY_NOT_FOUND','Ngành nghề không tồn tại.');
        if (!category.is_active) throw new ApiError(400,'CATEGORY_INACTIVE','Ngành nghề đã ngừng sử dụng.',[{field:'category_id',reason:'Chọn ngành nghề đang hoạt động.'}]);
        const location = await repo.lockLocation(input.province_code,input.ward_code);
        if (!location) throw new ApiError(400,'INVALID_LOCATION','Địa bàn không hợp lệ.',[{field:'ward_code',reason:'Chọn phường/xã đang hoạt động thuộc tỉnh đã chọn.'}]);
        if (input.city!==undefined && input.city!==location.city) throw new ApiError(400,'INVALID_LOCATION','Tên tỉnh/thành phố không khớp mã địa bàn.');
        // D05 checkpoint: no INSERT or COMMIT until D07A validates and persists
        // the structured schedule in this same transaction. Never create a
        // legacy-style job without slots, even if the caller supplies slots.
        throw new ApiError(503,'FEATURE_NOT_READY','Chưa thể gửi tin: phần lịch ca đang được hoàn thiện.');
      } finally {
        try { await client.query('ROLLBACK'); } finally { client.release(); }
      }
    },
  };
}
module.exports={jobService,employerJobService};
