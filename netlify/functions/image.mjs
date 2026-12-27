import {getStore} from '@netlify/blobs';
import {imageHandler,failure} from '../lib/core.mjs';
export const config={path:'/api/image/:id'};
export default async function(req,context){
 try{return await imageHandler(req,getStore({name:'trucker-gear-content-v1',consistency:'strong'}),context.params?.id||'');}
 catch(e){return failure(e);}
}
