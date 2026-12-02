import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const app=fs.readFileSync(new URL("./js/msb-app.js",import.meta.url),"utf8");
const start=app.indexOf("async function extractMSBFile(file){");
const end=app.indexOf("\nfunction renderMSBLibrary",start);
assert.ok(start>=0&&end>start,"Debe existir extractMSBFile");
const extractSource=app.slice(start,end);

function makePdf(pageCount,textPages=new Map(),ocrText="Texto reconocido"){
  let ocrCalls=0,canvasResets=0;
  const pdf={
    numPages:pageCount,
    async getPage(number){
      return {
        async getTextContent(){return {items:(textPages.get(number)||"").split(" ").filter(Boolean).map(str=>({str}))};},
        getViewport({scale}){return {width:100*scale,height:140*scale};},
        render(){return {promise:Promise.resolve()};}
      };
    }
  };
  const window={
    pdfjsLib:{GlobalWorkerOptions:{},getDocument(){return {promise:Promise.resolve(pdf)};}},
    Tesseract:{async recognize(){ocrCalls++;return {data:{text:ocrText}};}}
  };
  const document={createElement(name){
    assert.equal(name,"canvas");
    return {width:0,height:0,getContext(){return {};},set width(value){this._width=value;if(value===0)canvasResets++;},get width(){return this._width||0;},set height(value){this._height=value;},get height(){return this._height||0;}};
  }};
  const loadExternalScript=async(_url,ready)=>{if(!ready())window.Tesseract=window.Tesseract||{async recognize(){ocrCalls++;return {data:{text:ocrText}};}};};
  const extract=vm.runInNewContext("("+extractSource+")",{window,document,loadExternalScript,console});
  const file={name:"material.pdf",type:"application/pdf",size:1024,async arrayBuffer(){return new ArrayBuffer(8);}};
  return {run:()=>extract(file),get ocrCalls(){return ocrCalls;},get canvasResets(){return canvasResets;}};
}

{
  const test=makePdf(2,new Map([[1,"Texto seleccionable"],[2,"Otra página"]]));
  const result=await test.run();
  assert.equal(result.ocr,false,"Un PDF con texto seleccionable no debe activar OCR");
  assert.match(result.text,/Texto seleccionable/);
  assert.equal(test.ocrCalls,0);
}
{
  const test=makePdf(2,new Map([[1,"Texto seleccionable"]]));
  const result=await test.run();
  assert.equal(result.ocr,true,"Las páginas escaneadas de un PDF mixto deben usar OCR");
  assert.match(result.text,/Texto reconocido/);
  assert.equal(test.ocrCalls,1);
  assert.equal(test.canvasResets,1,"Debe liberar el canvas después del OCR");
  assert.equal(result.partial,false);
}
{
  const test=makePdf(7,new Map());
  const result=await test.run();
  assert.equal(result.ocr,true);
  assert.equal(test.ocrCalls,5,"Debe limitar el OCR a cinco páginas por análisis");
  assert.equal(result.partial,true,"Debe advertir cuando no se procesan todas las páginas escaneadas");
  assert.equal(test.canvasResets,5);
}
{
  const test=makePdf(1,new Map(),"");
  await assert.rejects(test.run(),/no se pudo reconocer texto/i,"No debe presentar un PDF escaneado vacío como texto extraído correctamente");
}


{
  const extractor=vm.runInNewContext("("+extractSource+")",{window:{},document:{},loadExternalScript:async()=>{},console});
  const longFile={name:"material.txt",type:"text/plain",size:90001,async text(){return "x".repeat(90001);}};
  const result=await extractor(longFile);
  assert.equal(result.text.length,90000,"Debe aplicar el límite de extracción de texto");
  assert.equal(result.partial,true,"Debe mantener el aviso de truncamiento aunque el formato aporte partial:false");
}

console.log("MSB scanned PDF OCR fallback checks: OK");
