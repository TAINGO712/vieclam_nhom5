'use strict';
const { ApiError } = require('../middleware/errorHandler');
function loginInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new ApiError(400, 'VALIDATION_ERROR', 'Dữ liệu đăng nhập không hợp lệ.');
  const unknown = Object.keys(body).filter(key => !['email', 'password'].includes(key));
  if (unknown.length) throw new ApiError(400, 'FIELD_NOT_ALLOWED', 'Trường không được phép.', unknown.map(field => ({ field, reason: 'Không thuộc yêu cầu đăng nhập.' })));
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const details = [];
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) details.push({ field: 'email', reason: 'Email không hợp lệ.' });
  // Do not trim or apply registration password rules to existing credentials.
  if (typeof body.password !== 'string' || !body.password.length) details.push({ field: 'password', reason: 'Vui lòng nhập mật khẩu.' });
  if (details.length) throw new ApiError(400, 'VALIDATION_ERROR', 'Dữ liệu đăng nhập không hợp lệ.', details);
  return { email, password: body.password };
}
module.exports = { loginInput };
