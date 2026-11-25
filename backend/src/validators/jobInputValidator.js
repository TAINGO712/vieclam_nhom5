'use strict';
const { ApiError } = require('../middleware/errorHandler');
const { validId } = require('./registerValidator');
const statuses = ['RECRUITING','FILLED','COMPLETED','EXPIRED','CANCELLED'];
const moderationStatuses = ['PENDING','APPROVED','REJECTED'];
function employerJobQuery(params) {
  const query = {}, invalid = () => { throw new ApiError(400,'INVALID_QUERY','Bộ lọc tin tuyển dụng không hợp lệ.'); };
  for (const [key,value] of params) {
    if (!['status','moderation_status','page','size'].includes(key) || Object.hasOwn(query,key) || /[\x00-\x1f\x7f]/.test(value)) invalid();
    query[key] = value.trim();
  }
  if (query.status !== undefined && !statuses.includes(query.status)) invalid();
  if (query.moderation_status !== undefined && !moderationStatuses.includes(query.moderation_status)) invalid();
  for (const [key,fallback,max] of [['page',1,Number.MAX_SAFE_INTEGER],['size',20,100]]) {
    if (query[key] !== undefined && (!/^[1-9]\d*$/.test(query[key]) || !Number.isSafeInteger(Number(query[key])) || Number(query[key])>max)) invalid();
    query[key] = Number(query[key] ?? fallback);
  }
  if (!Number.isSafeInteger((query.page-1)*query.size)) invalid();
  return query;
}
// D05 validates content and the schedule envelope only. D07A must validate all
// slot/date rules and save job+slots atomically before removing the service gate.
function jobInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400,'VALIDATION_ERROR','Cần một object JSON.');
  const allowed = ['title','description','category_id','work_time','salary_min','salary_max','salary_unit','province_code','ward_code','city','location_detail','schedule_type','schedule_mode','schedule_start_date','schedule_end_date','time_slots'];
  const unknown = Object.keys(body).filter(key=>!allowed.includes(key));
  if (unknown.length) throw new ApiError(400,'FIELD_NOT_ALLOWED','Có trường không được phép.',unknown.map(field=>({field,reason:'Không thuộc dữ liệu tạo tin.'})));
  const input = {}, details = [];
  for (const [field,max] of [['title',200],['description',20000],['work_time',5000],['location_detail',255],['province_code',16],['ward_code',16]]) {
    const value = body[field];
    if (typeof value !== 'string' || !value.trim() || value.includes('\u0000') || [...value.trim()].length>max) details.push({field,reason:`Nhập từ 1 đến ${max} ký tự.`});
    else input[field] = value.trim();
  }
  input.category_id = typeof body.category_id==='string' ? body.category_id.trim() : body.category_id;
  if (!validId(input.category_id)) details.push({field:'category_id',reason:'Chọn mã ngành nghề hợp lệ.'});
  for (const field of ['salary_min','salary_max']) {
    const value = typeof body[field]==='string' ? body[field].trim() : body[field];
    if (typeof value!=='string' || !/^\d{1,10}(\.\d{1,2})?$/.test(value)) details.push({field,reason:'Nhập chuỗi tiền từ 0 đến 9999999999.99, tối đa 2 số lẻ.'});
    else { const [whole,fraction=''] = value.split('.'); input[field] = BigInt(whole).toString()+'.'+fraction.padEnd(2,'0'); }
  }
  if (input.salary_min && input.salary_max && BigInt(input.salary_min.replace('.',''))>BigInt(input.salary_max.replace('.',''))) details.push({field:'salary_max',reason:'Lương tối đa phải lớn hơn hoặc bằng lương tối thiểu.'});
  input.salary_unit = typeof body.salary_unit==='string' ? body.salary_unit.trim() : body.salary_unit;
  if (!['HOUR','DAY','SHIFT','MONTH'].includes(input.salary_unit)) details.push({field:'salary_unit',reason:'Chọn đơn vị lương hợp lệ.'});
  if (Object.hasOwn(body,'city')) {
    if (typeof body.city!=='string' || !body.city.trim() || body.city.includes('\u0000') || [...body.city.trim()].length>100) details.push({field:'city',reason:'Tên tỉnh/thành phố không hợp lệ.'});
    else input.city = body.city.trim();
  }
  if (!['WEEKLY','ONE_TIME'].includes(body.schedule_type)) details.push({field:'schedule_type',reason:'Chọn lịch WEEKLY hoặc ONE_TIME.'});
  if (body.schedule_mode!==undefined && !['ANY','ALL'].includes(body.schedule_mode)) details.push({field:'schedule_mode',reason:'Chọn ANY hoặc ALL.'});
  if (!Array.isArray(body.time_slots) || body.time_slots.length<1 || body.time_slots.length>21) details.push({field:'time_slots',reason:'Tin mới bắt buộc có từ 1 đến 21 ca làm việc.'});
  if (details.length) throw new ApiError(400,'VALIDATION_ERROR','Vui lòng kiểm tra nội dung tin.',details);
  return {...input,schedule_type:body.schedule_type,schedule_mode:body.schedule_mode ?? 'ANY',schedule_start_date:body.schedule_start_date,schedule_end_date:body.schedule_end_date,time_slots:body.time_slots};
}
module.exports = { employerJobQuery,jobInput };
