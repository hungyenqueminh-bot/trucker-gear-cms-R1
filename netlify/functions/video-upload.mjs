import {getStore} from '@netlify/blobs';
import {videoUploadHandler,failure} from '../lib/core.mjs';
export const config={path:'/api/video-upload'};
export default async function(req){
 try{return await videoUploadHandler(req,getStore({name:'trucker-gear-content-v1',consistency:'strong'}),globalThis.Netlify?.env?.get('ADMIN_PASSWORD')??process.env.ADMIN_PASSWORD);}
 catch(e){return failure(e);}
}
