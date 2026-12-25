// Material ID estimate for single-atlas supplied models. Albedo is never altered.
// R=metallic, G=roughness, B=oxide mask. Rust always zeros metallic, including mip blends.
export function makeVehicleMaterialMap(pixels){
 const map=new Uint8Array(pixels.length);for(let i=0;i<pixels.length;i+=4){const r=pixels[i]/255,g=pixels[i+1]/255,b=pixels[i+2]/255,max=Math.max(r,g,b),min=Math.min(r,g,b),sat=(max-min)/Math.max(max,.001),lum=.2126*r+.7152*g+.0722*b;
  const oxide=Math.min(1,Math.max(0,(r-g-.035)*9))*Math.min(1,Math.max(0,(g-b-.025)*12))*Math.min(1,Math.max(0,(.68-max)*7));
  const chrome=(1-Math.min(1,sat*4))*Math.min(1,Math.max(0,(lum-.52)*5));
  const rubber=lum<.12;let metal=chrome*.96*(oxide>.12?0:1),rough=rubber?.94:chrome>.3?.12:.48;rough=Math.max(rough,oxide*.96);
  map[i]=Math.round(metal*255);map[i+1]=Math.round(rough*255);map[i+2]=Math.round(oxide*255);map[i+3]=255;
 }return map;
}
export function uploadVehicleMaterials(wasm,variant,pixels,size){wasm.upload_vehicle_material_map(variant,makeVehicleMaterialMap(pixels),size);}
