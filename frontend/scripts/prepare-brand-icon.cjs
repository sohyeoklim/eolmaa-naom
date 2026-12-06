const fs=require('node:fs/promises');
const path=require('node:path');
const {generateImageAsync,getPngInfo}=require('@expo/image-utils');

async function main(){
  const projectRoot=path.resolve(__dirname,'..');
  const target=path.join(projectRoot,'assets/jeongchongmu-icon.png');
  const {source}=await generateImageAsync({projectRoot,cacheType:'brand-icon'}, {
    src:path.join(projectRoot,'assets/jeongchongmu-logo.png'),width:1024,height:1024,
    resizeMode:'contain',backgroundColor:'#FFFFFF',removeTransparency:true,
  });
  await fs.writeFile(target,source);
  const {width,height}=await getPngInfo(target);
  if(width!==1024||height!==1024)throw Error('App icon must be 1024 × 1024.');
  console.log('Prepared 1024 × 1024 app icon; original logo preserved.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
