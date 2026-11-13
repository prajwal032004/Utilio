export async function mainDetect(image,report,signal) {
  const checkpoint=async (percent,label)=>{signal.throwIfAborted();report(percent,label);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));signal.throwIfAborted()};
  await checkpoint(32,"Preparing WebAssembly");
  const {FaceLandmarker,FilesetResolver}=await import("./vendor/vision_bundle.mjs");
  const wasm=await FilesetResolver.forVisionTasks("/portrait-engine/vendor/wasm");
  await checkpoint(45,"Initializing face detector");
  const detector=await FaceLandmarker.createFromOptions(wasm,{
    baseOptions:{modelAssetPath:"/portrait-engine/face_landmarker.task",delegate:"CPU"},
    runningMode:"IMAGE",numFaces:6,minFaceDetectionConfidence:.45,minFacePresenceConfidence:.45
  });
  try { await checkpoint(75,"Detecting facial landmarks");return detector.detect(image).faceLandmarks.map(face=>face.map(({x,y})=>({x,y}))); }
  finally { detector.close(); }
}
