import test from 'node:test';
import assert from 'node:assert/strict';
import {groundedAnswer, normalizeSources} from './grounding.mjs';
const port={url:'https://www.portdebarcelona.cat/es/armadores',title:'Armadores',content:'Operaciones marítimas'};
test('sources are retrieved before generation and model URLs are not presented as sources',async()=>{
 const actions=[];
 const result=await groundedAnswer(async(action,payload)=>{
  actions.push(action);
  if(action==='search')return {results:[port]};
  assert.match(payload.prompt,/Operaciones marítimas/);
  return {text:'Texto [creado](https://fantasma.invalid)'};
 },{query:'fuentes',prompt:'Responde con precisión'});
 assert.deepEqual(actions,['search','generate']);
 assert.match(result.text,/portdebarcelona\.cat\/es\/armadores/);
 assert.doesNotMatch(result.text,/fantasma/);
});
test('unsafe links, credentials and duplicate results are filtered',()=>{
 assert.equal(normalizeSources([port,port,{url:'javascript:alert(1)'},{url:'https://user:pass@example.org/'}]).length,1);
});
test('retrieved references survive text-model quota failures',async()=>{
 const result=await groundedAnswer(async action=>{
  if(action==='search')return {results:[port]};throw Error('quota');
 },{query:'servicios',prompt:'resumen'});
 assert.match(result.text,/no se pudo generar un resumen/);
 assert.match(result.text,/portdebarcelona\.cat/);
});
