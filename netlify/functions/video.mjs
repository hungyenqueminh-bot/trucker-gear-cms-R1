import {getStore} from '@netlify/blobs';
import {videoHandler,failure} from '../lib/core.mjs';
export const config={path:'/api/video/:id'};
export default async function(req,context){
 try{return await videoHandler(req,getStore({name:'trucker-gear-content-v1',consistency:'strong'}),context.params?.id||'');}
 catch(e){return failure(e);}
}
