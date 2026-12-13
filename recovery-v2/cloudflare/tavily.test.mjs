import test from 'node:test';
import assert from 'node:assert/strict';
import {createProviderService} from '../edge/providers.mjs';

test('Tavily search uses the fixed origin and never follows upstream redirects',async()=>{
 const fetchImpl=async(url,request)=>{
  assert.equal(url,'https://api.tavily.com/search');
  assert.equal(request.redirect,'manual');
  assert.equal(request.headers.Authorization,'Bearer fixture');
  assert.deepEqual(JSON.parse(request.body),{query:'Port de Barcelona',max_results:2,search_depth:'basic',include_answer:false,include_raw_content:false,include_images:false});
  return new Response(null,{status:307,headers:{location:'https://example.test/'}});
 };
 await assert.rejects(createProviderService({env:{TAVILY_API_KEY:'fixture'},fetchImpl}).search('Port de Barcelona',2),/Search unavailable/);
});

test('Tavily search exposes source fields, not private provider metadata',async()=>{
 const source={title:'Autoridad Portuaria',url:'https://www.portdebarcelona.cat/',content:'Puerto de Barcelona',score:0.91};
 const fetchImpl=async()=>Response.json({results:[{...source,metadata:'not for client'}]});
 assert.deepEqual((await createProviderService({env:{TAVILY_API_KEY:'fixture'},fetchImpl}).search('Port de Barcelona',2)).results,[source]);
});
