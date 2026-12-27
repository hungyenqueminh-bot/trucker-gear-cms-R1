import {getStore} from '@netlify/blobs';
import {uploadHandler,failure} from '../lib/core.mjs';
export const config={path:'/api/upload'};
export default async function(req){
 try{return await uploadHandler(req,getStore({name:'trucker-gear-content-v1',consistency:'strong'}),globalThis.Netlify?.env?.get('ADMIN_PASSWORD')??process.env.ADMIN_PASSWORD);}
 catch(e){return failure(e);}
}
