import {randomBytes, createHmac} from 'node:crypto';
import {authorize, json} from './core.mjs';

export const sessionLifetime = 60 * 60;
const cookieName = '__Host-truckergear-admin';

function tokenFrom(request) {
  const entry = (request.headers.get('cookie') || '').split(';').map(s => s.trim())
    .find(s => s.startsWith(cookieName + '='));
  const value = entry?.slice(cookieName.length + 1);
  return /^[0-9a-f]{64}$/.test(value || '') ? value : null;
}

// Including the configured password makes existing sessions unusable after password rotation.
function storageKey(token, password) {
  return 'admin-sessions-1h/' + createHmac('sha256', password).update(token).digest('hex');
}

function allowed(request) {
  const origin = request.headers.get('origin');
  return request.headers.get('x-truckergear-admin') === '1'
    && (!origin || origin === new URL(request.url).origin);
}

async function lookup(request, store, password, now) {
  const token = tokenFrom(request);
  if (!token || !password || !allowed(request)) return null;
  const key = storageKey(token,password);
  const record = await store.getWithMetadata(key,{type:'json',consistency:'strong'});
  if (!record || !(record.data.expiresAt > now)) return null;
  return {token, key, record};
}

function result(token, expiresAt) {
  const response = json({ok:true, expiresAt});
  response.headers.set('Set-Cookie',cookieName+'='+token+'; Max-Age='+(token ? sessionLifetime : 0)+'; Path=/; Secure; HttpOnly; SameSite=Strict');
  return response;
}

export async function sessionHandler(request,store,password,now=Date.now()) {
  if (!allowed(request)) return json({error:'Yêu cầu quản trị không hợp lệ.'},403);
  const expiresAt = now + sessionLifetime * 1000;
  if(request.method === 'POST' && request.headers.has('authorization')) {
    const denied = authorize(request,password);
    if(denied)return denied;
    const token = randomBytes(32).toString('hex');
    await store.setJSON(storageKey(token,password),{expiresAt},{onlyIfNew:true});
    return result(token,expiresAt);
  }
  const session = await lookup(request,store,password,now);
  if(request.method === 'DELETE') {
    if(session)await store.delete(session.key);
    return result('',0);
  }
  if(!session)return json({error:'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại.'},401);
  if(request.method === 'GET')return json({ok:true,expiresAt:session.record.data.expiresAt});
  if(request.method !== 'POST')return json({error:'Method not allowed'},405);
  const saved = await store.setJSON(session.key,{expiresAt},{onlyIfMatch:session.record.etag});
  if(!saved.modified)return json({error:'Phiên đã thay đổi. Hãy kiểm tra lại trước khi nhập.'},409);
  return result(session.token,expiresAt);
}

export async function withSession(handler,req,store,password) {
  if(req.headers.has('authorization') || !tokenFrom(req) || !allowed(req))
    return handler(req,store,password);
  if(!(await lookup(req,store,password,Date.now())))
    return json({error:'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại.'},401);
  const headers=new Headers(req.headers);
  headers.set('Authorization','Bearer '+password);
  return handler(new Request(req,{headers}),store,password);
}
