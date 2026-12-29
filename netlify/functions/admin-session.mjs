import {getStore} from '@netlify/blobs';
import {failure} from '../lib/core.mjs';
import {sessionHandler} from '../lib/session.mjs';
export const config={path:'/api/admin-session'};
export default async function(req){
 try {return await sessionHandler(req,getStore({name:'trucker-gear-content-v1',consistency:'strong'}),process.env.ADMIN_PASSWORD||globalThis.Netlify?.env?.get('ADMIN_PASSWORD'))}
 catch(error){return failure(error)}
}
