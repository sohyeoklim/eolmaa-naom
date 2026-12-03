package kr.jeongchongmu.global.util;

import java.awt.image.BufferedImage;
import java.io.*;
import java.util.Base64;
import javax.imageio.ImageIO;
import org.springframework.http.HttpStatus;

public final class SafeImage {
 public static byte[] decode(String encoded,int target){
  if(encoded==null||encoded.length()>2_800_000)throw ServiceValues.error(HttpStatus.BAD_REQUEST,"이미지는 JPG·PNG, 2MB 이하로 선택해 주세요.");
  try{
   byte[] bytes=Base64.getDecoder().decode(encoded);if(bytes.length>2_000_000)throw new IOException();
   try(var input=ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))){
    var readers=ImageIO.getImageReaders(input);if(!readers.hasNext())throw new IOException();var reader=readers.next();
    try{reader.setInput(input);String format=reader.getFormatName();if(!format.equalsIgnoreCase("png")&&!format.equalsIgnoreCase("jpeg"))throw new IOException();
     int w=reader.getWidth(0),h=reader.getHeight(0);if(w<1||h<1||w>4096||h>4096)throw new IOException();
     var param=reader.getDefaultReadParam();int sample=Math.max(1,Math.max(w,h)/target);param.setSourceSubsampling(sample,sample,0,0);var source=reader.read(0,param);
     double scale=Math.min(1.0,(double)target/Math.max(source.getWidth(),source.getHeight()));
     var image=new BufferedImage(Math.max(1,(int)(source.getWidth()*scale)),Math.max(1,(int)(source.getHeight()*scale)),BufferedImage.TYPE_INT_ARGB);
     var graphics=image.createGraphics();try{graphics.drawImage(source,0,0,image.getWidth(),image.getHeight(),null);}finally{graphics.dispose();}
     var output=new ByteArrayOutputStream();ImageIO.write(image,"png",output);if(output.size()>2_000_000)throw new IOException();return output.toByteArray();
    }finally{reader.dispose();}
   }
  }catch(Exception e){if(e instanceof org.springframework.web.server.ResponseStatusException status)throw status;throw ServiceValues.error(HttpStatus.BAD_REQUEST,"이미지는 JPG·PNG, 4096px·2MB 이하로 선택해 주세요.");}
 }
}
