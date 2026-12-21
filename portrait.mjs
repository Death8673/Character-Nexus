// Only raster images or HTTPS URLs; uploaded images remain in the local character backup.
export function portraitUrl(value=''){
 const s=String(value||'').trim();if(!s)return '';
 if(s.length>2048||/[\r\n\t]/.test(s))throw Error('Invalid portrait URL.');
 const u=new URL(s);if(u.protocol!=='https:'||!u.hostname||u.username||u.password)throw Error('Use a public HTTPS image URL without credentials.');
 return u.href;
}
export function portraitData(value=''){
 if(!value)return '';
 if(typeof value!=='string'||value.length>2800000||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Unsupported portrait data. Use a PNG, JPEG or WebP image under 2 MB.');
 return value;
}
export function sheetsUrl(value){
 const u=new URL(String(value).trim());if(u.protocol!=='https:'||u.hostname!=='docs.google.com'||!/^\/spreadsheets\/d\/[A-Za-z0-9_-]+(?:\/|$)/.test(u.pathname))throw Error('Paste a Google Sheets spreadsheet URL.');
 return u.origin+u.pathname.match(/^\/spreadsheets\/d\/[A-Za-z0-9_-]+/)[0]+'/edit';
}
export async function readPortrait(file){
 if(!file||!/^image\/(png|jpeg|webp|gif)$/.test(file.type)||file.size>15*1024*1024)throw Error('Choose a PNG, JPEG, WebP or GIF under 15 MB.');
 const src=URL.createObjectURL(file);try{
  const img=new Image();img.src=src;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error('Image dimensions too large.');
  const factor=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(img.naturalWidth*factor));canvas.height=Math.max(1,Math.round(img.naturalHeight*factor));
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
  return portraitData(canvas.toDataURL('image/webp',0.85));
 }finally{URL.revokeObjectURL(src);}
}
