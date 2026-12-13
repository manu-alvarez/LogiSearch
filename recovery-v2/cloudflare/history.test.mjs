import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {createHistory} from './history-store.mjs';
import {imageIdea,imageLabel,imagePrompt} from './image-prompt.mjs';

test('a later session can recover the exact search and image after a reload',async()=>{
 const factory=new IDBFactory(), first=createHistory(factory);
 const png=new Blob([Uint8Array.of(137,80,78,71)],{type:'image/png'});
 const search=await first.put({kind:'search',label:'Puerto de Barcelona',body:'Resultados originales'});
 const image=await first.put({kind:'image',label:'Contenedores 3D',blob:png});
 const reopened=createHistory(factory);
 assert.deepEqual(new Set((await reopened.list()).map(x=>x.id)),new Set([search.id,image.id]));
 assert.equal((await reopened.get(search.id)).body,'Resultados originales');
 assert.deepEqual(new Uint8Array(await (await reopened.get(image.id)).blob.arrayBuffer()),Uint8Array.of(137,80,78,71));
 await reopened.remove(image.id);
 assert.equal(await first.get(image.id),undefined);assert.equal((await first.list()).length,1);
});
test('a full history rejects new entries instead of deleting older work',async()=>{
 const storage=createHistory(new IDBFactory(),240);
 const old=await storage.put({kind:'search',label:'Guardado',body:'x'.repeat(78)});
 await assert.rejects(storage.put({kind:'search',label:'Nuevo',body:'x'.repeat(78)}),/Historial lleno/);
 assert.equal((await storage.get(old.id)).label,'Guardado');assert.equal((await storage.list()).length,1);
});
test('image presets clearly describe the subject; free text is not replaced',()=>{
 const idea=imageIdea('Contenedores 3D');
 assert.match(idea,/ISO intermodal shipping containers/);
 assert.match(idea,/locking bars/);
 assert.equal(imageLabel(idea),'Contenedores 3D');
 assert.match(imagePrompt('Una grúa amarilla','realista'),/^Una grúa amarilla/);
 assert.ok(imagePrompt('x'.repeat(600),'realista').length<=500);
});
