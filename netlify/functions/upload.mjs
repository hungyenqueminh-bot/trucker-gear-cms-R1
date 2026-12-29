import {withSession} from '../lib/session.mjs';
import {getStore} from '@netlify/blobs';
import {uploadHandler,failure} from '../lib/core.mjs';
export const config={path:'/api/upload'};
export default async function(req){
 try{return await withSession(uploadHandler,req,getStore({name:'trucker-gear-content-v1',consistency:'strong'}),process.env.ADMIN_PASSWORD||globalThis.Netlify?.env?.get('ADMIN_PASSWORD'));}
 catch(e){return failure(e);}
}
