self.exports = {};
importScripts("./vendor/vision_bundle.js");
self.onmessage = async ({data:{bitmap}}) => {
  let detector;
  const progress=(percent,label)=>self.postMessage({progress:percent,label});
  try {
    const {FaceLandmarker,FilesetResolver}=self.exports;
    progress(32,"Preparing WebAssembly");
    const wasm=await FilesetResolver.forVisionTasks("/portrait-engine/vendor/wasm");
    progress(45,"Initializing face detector");
    detector=await FaceLandmarker.createFromOptions(wasm,{
      baseOptions:{modelAssetPath:"/portrait-engine/face_landmarker.task",delegate:"CPU"},
      runningMode:"IMAGE",numFaces:6,minFaceDetectionConfidence:.45,minFacePresenceConfidence:.45
    });
    progress(75,"Detecting facial landmarks");
    const result=detector.detect(bitmap);
    self.postMessage({faces:result.faceLandmarks.map(face=>face.map(({x,y})=>({x,y})))});
  } catch(e) { self.postMessage({error:e instanceof Error?e.message:"Local landmark detection failed."}); }
  finally { bitmap.close();detector?.close();self.close(); }
};
