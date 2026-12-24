#!/bin/sh
# Renders the steel cut-outs and saves them as web images. Needs Blender 5.3 and a GPU.
set -e
T=$(mktemp -d); T=$(cygpath -m "$T" 2>/dev/null || echo "$T")
"${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b --factory-startup -P scripts/bars/render.py -- "$T" "${1:-8,10,12,16,20,25,ends,face,loop,cage,cross}" "${2:-200}" | grep -E "DONE|Error"
node -e "
const s=require('sharp'),fs=require('fs');(async()=>{for(const f of fs.readdirSync('$T')){const n=f.replace('.png',''),bar=/^\d+$/.test(n);let i=s('$T/'+f);
if(bar){const {info}=await s('$T/'+f).trim().toBuffer({resolveWithObject:true});i=s('$T/'+f).extract({left:-info.trimOffsetLeft,top:0,width:info.width,height:(await s('$T/'+f).metadata()).height}).resize({height:1400})}
if(n=='face')i=i.resize(160);const o=await i.webp({quality:84,alphaQuality:90}).toFile('public/images/steel/'+n+'.webp');console.log(n,o.width+'x'+o.height,(o.size/1024|0)+'KB')}})()"
