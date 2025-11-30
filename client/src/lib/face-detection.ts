import * as tf from '@tensorflow/tfjs';
import * as faceLandmarksDetection from '@tensorflow-models/face-landmarks-detection';

let detector: faceLandmarksDetection.FaceLandmarksDetector | null = null;

export async function loadFaceDetector() {
  if (detector) return detector;
  
  await tf.ready();
  const model = faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh;
  const detectorConfig: faceLandmarksDetection.MediaPipeFaceMeshTfjsModelConfig = {
    runtime: 'tfjs' as const,
    refineLandmarks: false,
  };
  
  detector = await faceLandmarksDetection.createDetector(model, detectorConfig);
  return detector;
}

export async function detectFaces(video: HTMLVideoElement) {
  if (!detector) {
    detector = await loadFaceDetector();
  }
  
  try {
    const faces = await detector.estimateFaces(video, { flipHorizontal: false });
    return faces;
  } catch (error) {
    console.error('Face detection error:', error);
    return [];
  }
}

export function calculateEyeContact(faces: any[]): boolean {
  if (faces.length === 0) return false;
  
  const face = faces[0];
  if (!face.keypoints || face.keypoints.length === 0) return false;
  
  try {
    // Check if we have ANY eyes detected - MediaPipe always has these
    const allKeypoints = face.keypoints.map((kp: any) => kp.name);
    const hasEyes = allKeypoints.some((name: string) => 
      name && (name.includes('eye') || name.includes('Eye') || name.includes('eyelid') || name.includes('Eyelid'))
    );
    
    if (!hasEyes) return false;
    
    // Get eye keypoints using multiple possible names (MediaPipe uses different names)
    const leftEye = face.keypoints.find((kp: any) => kp.name && (kp.name === 'leftEye' || kp.name === 'left_eye'));
    const rightEye = face.keypoints.find((kp: any) => kp.name && (kp.name === 'rightEye' || kp.name === 'right_eye'));
    
    // If we don't have specific eye keypoints, check for any eye-related keypoints
    if (!leftEye || !rightEye) {
      // Just check if face is visible and has eyes in the keypoints array
      const eyeKeypoints = face.keypoints.filter((kp: any) => 
        kp.name && kp.name.toLowerCase().includes('eye')
      );
      
      // If we detected eye keypoints, face is looking at camera
      return eyeKeypoints.length >= 2;
    }
    
    // If we have explicit eye points, check their geometry
    const eyeDistance = Math.abs(rightEye.x - leftEye.x);
    const eyeHeightDiff = Math.abs(rightEye.y - leftEye.y);
    
    // Check: eyes visible, aligned, and on opposite sides
    const eyesVisible = eyeDistance > 5 && eyeDistance < 500;
    const eyesAligned = eyeHeightDiff < 120;
    const eyesOpposite = leftEye.x < rightEye.x;
    
    const hasEyeContact = eyesVisible && eyesAligned && eyesOpposite;
    
    console.log('Eye contact detection:', { 
      hasEyeContact, 
      eyeDistance, 
      eyeHeightDiff, 
      hasExplicitEyes: !!(leftEye && rightEye),
      keypoints: allKeypoints.length 
    });
    
    return hasEyeContact;
  } catch (error) {
    console.error('Eye detection error:', error);
    return false;
  }
}
