import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read=path=>readFile(new URL("../"+path,import.meta.url),"utf8");
test("V24 drawing module and full-screen CSS use matching V24 element IDs",async()=>{
 const js=await read("modules/drawing-tools/v24-drawing-tools.js"),css=await read("assets/css/full-screen-dynamic.css");
 assert.match(js,/canvas\.id="v24-drawing-layer"/);assert.match(js,/bar\.id="v24-drawing-tools"/);
 assert.match(css,/#v24-drawing-layer\{/);assert.match(css,/#v24-drawing-tools\{/);
 assert.match(css,/#app\.is-symbol-transitioning #v24-drawing-layer/);
 assert.doesNotMatch(css,/#v9-drawing-(?:layer|tools)/);
 assert.match(css,/--v24-safe-top/);assert.match(css,/--v24-card-zone/);assert.match(css,/--v24-timeframe-ch/);
 assert.doesNotMatch(css,/--v9-/);
});
test("V24 drawing persistence is normalized and validates every supported shape",async()=>{
 const js=await read("modules/drawing-tools/v24-drawing-tools.js");
 assert.match(js,/coordinateSpace:"normalized"/);assert.match(js,/version:2/);
 for(const shape of ["line","arrow","rect","tri","ellipse"])assert.ok(js.includes('shape.type==="'+shape+'"'),shape);
 assert.match(js,/function validStroke\(/);assert.match(js,/function validShape\(/);
 assert.doesNotMatch(js,/viewW=w;viewH=h;save\(\)/);
 assert.match(js,/normalScale=Math\.hypot\(nx,ny\)/);
 assert.match(js,/z\.n=\{x:nx\/normalScale,y:ny\/normalScale\}/);
 assert.match(js,/z\.length=directionLength/);
});

test("V24 drawing migration only rewrites the known legacy array format",async()=>{
 const js=await read("modules/drawing-tools/v24-drawing-tools.js");
 assert.match(js,/if\(Array\.isArray\(raw\)\)\{/);
 assert.match(js,/raw\?\.version===2&&raw\.coordinateSpace==="normalized"/);
 assert.match(js,/Unknown or malformed envelopes are not legacy pixel data/);
 assert.match(js,/Unknown or malformed envelopes are not legacy pixel data; never rewrite them\.\s*strokes=\[\];/);
});
