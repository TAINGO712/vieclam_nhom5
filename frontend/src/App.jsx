import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { httpClient } from './api/httpClient.js';
import { lazy, Suspense } from 'react';

const LocationPreviewPage = import.meta.env.DEV ? lazy(() => import('./pages/dev/LocationPreviewPage.jsx')) : null;

function FoundationPage() {
  const [connection, setConnection] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setConnection('loading');
    httpClient('/health', { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setConnection(data.status === 'ok' && data.database === 'connected' ? 'ready' : 'error'); })
      .catch(() => { if (!controller.signal.aborted) setConnection('error'); });
    return () => controller.abort();
  }, [attempt]);
  return <main className="foundation">
    <p className="eyebrow">CDTN2 · NHÓM 5</p>
    <h1>Việc làm sinh viên</h1>
    <p className="intro">Kết nối sinh viên với cơ hội việc làm phù hợp.</p>
    <section className="status-card" aria-labelledby="foundation-title">
      <span className="badge">D00 · Nền dự án v4.1</span>
      <h2 id="foundation-title">Đang chuẩn bị nền tảng</h2>
      <p>Các chức năng tìm việc, ứng tuyển và quản lý sẽ được bổ sung theo từng đợt triển khai.</p>
      <p className={`connection ${connection}`} role="status" aria-live="polite">
        <span aria-hidden="true" className="dot" />
        {connection === 'loading' ? 'Đang kiểm tra kết nối…' : connection === 'ready' ? 'Kết nối hệ thống sẵn sàng' : 'Chưa kết nối được hệ thống'}
      </p>
      {connection === 'error' && <button onClick={() => setAttempt(value => value + 1)}>Thử lại</button>}
    </section>
    <footer>Đồ án tốt nghiệp 2 · Tài, Phương, Khang</footer>
  </main>;
}

export default function App() {
  return <Routes>
    {import.meta.env.DEV && <Route path="/dev/locations" element={<Suspense fallback={<p>Đang tải…</p>}><LocationPreviewPage /></Suspense>} />}
    <Route path="/" element={<FoundationPage />} />
    <Route path="*" element={<main className="foundation"><h1>Trang không tồn tại</h1><Link to="/">Về trang chủ</Link></main>} />
  </Routes>;
}
