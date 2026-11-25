import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import LocationSelector from '../../components/LocationSelector.jsx';
import {getJobCategories} from '../../api/jobApi.js';
import '../../styles/employer-jobs.css';
export default function CreateJobPage() {
  const [form,setForm] = useState({title:'',description:'',work_time:'',category_id:'',salary_min:'',salary_max:'',salary_unit:'HOUR',province_code:'',ward_code:'',location_detail:''});
  const [catalog,setCatalog] = useState({status:'loading',data:[]}),[attempt,setAttempt] = useState(0);
  useEffect(()=>{
    const controller = new AbortController();setCatalog({status:'loading',data:[]});
    getJobCategories({signal:controller.signal}).then(payload=>{if (!controller.signal.aborted) setCatalog({status:'ready',data:payload.data});})
      .catch(()=>{if (!controller.signal.aborted) setCatalog({status:'error',data:[]});});
    return ()=>controller.abort();
  },[attempt]);
  const change = e=>setForm(current=>({...current,[e.target.name]:e.target.value}));
  return <main id="main-content" className="site-container employer-jobs-page">
    <p className="section-kicker">NHÀ TUYỂN DỤNG</p><h1>Tạo tin tuyển dụng</h1><Link to="/employer/jobs">← Tin tuyển dụng của tôi</Link>
    <p className="employer-job-notice" id="create-job-availability">Chức năng gửi tin sẽ mở khi hoàn tất phần lịch ca. Nội dung nhập hiện chỉ ở trang này, chưa được lưu. Tin gửi thành công sẽ ở trạng thái chờ kiểm duyệt.</p>
    <form className="employer-panel employer-job-form" onSubmit={e=>e.preventDefault()} aria-describedby="create-job-availability">
      <label>Tiêu đề *<input name="title" value={form.title} onChange={change} maxLength={200} required/></label>
      <label>Mô tả công việc *<textarea name="description" value={form.description} onChange={change} maxLength={20000} rows={6} required/></label>
      <div className="employer-form-field"><label htmlFor="job-category">Ngành nghề *</label><select id="job-category" name="category_id" value={form.category_id} onChange={change} required disabled={catalog.status!=='ready'}><option value="">Chọn ngành nghề</option>
        {form.category_id && !catalog.data.some(c=>c.category_id===form.category_id) && <option value={form.category_id} disabled>Ngành nghề không còn khả dụng</option>}
        {catalog.data.map(c=><option key={c.category_id} value={c.category_id}>{c.name}</option>)}</select></div>
      {catalog.status==='loading' && <p role="status">Đang tải ngành nghề…</p>}
      {catalog.status==='error' && <p role="alert">Không tải được ngành nghề. <button type="button" onClick={()=>setAttempt(n=>n+1)}>Thử lại ngành nghề</button></p>}
      {catalog.status==='ready' && !catalog.data.length && <p role="status">Không có ngành nghề đang hoạt động.</p>}
      <button type="button" disabled={catalog.status==='loading'} onClick={()=>setAttempt(n=>n+1)}>Tải lại ngành nghề</button>
      <div className="employer-salary-fields"><label>Lương tối thiểu (VND) *<input name="salary_min" inputMode="decimal" value={form.salary_min} onChange={change} pattern="[0-9]{1,10}(\.[0-9]{1,2})?" required/></label>
        <label>Lương tối đa (VND) *<input name="salary_max" inputMode="decimal" value={form.salary_max} onChange={change} pattern="[0-9]{1,10}(\.[0-9]{1,2})?" required/></label>
        <div className="employer-form-field"><label htmlFor="job-salary-unit">Đơn vị lương *</label><select id="job-salary-unit" name="salary_unit" value={form.salary_unit} onChange={change}>{Object.entries({HOUR:'Theo giờ',DAY:'Theo ngày',SHIFT:'Theo ca',MONTH:'Theo tháng'}).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></div></div>
      <LocationSelector required value={form} onChange={value=>setForm(current=>({...current,...value}))}/>
      <label>Địa chỉ cụ thể *<input name="location_detail" value={form.location_detail} onChange={change} maxLength={255} required/></label>
      <label>Mô tả thời gian làm việc *<textarea name="work_time" value={form.work_time} onChange={change} maxLength={5000} rows={3} required/></label>
      <section className="employer-schedule-placeholder" aria-labelledby="job-schedule-heading"><h2 id="job-schedule-heading">Lịch ca làm việc</h2><p>Tin mới cần từ 1 đến 21 ca theo tuần hoặc theo ngày cụ thể. Phần nhập lịch ca đang được hoàn thiện.</p></section>
      <button type="submit" disabled>Gửi kiểm duyệt (chưa sẵn sàng)</button>
    </form>
  </main>;
}
