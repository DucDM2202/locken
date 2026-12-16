/**
 * Khung camera chụp/quay trực tiếp. Native = CameraView của expo-camera.
 * Web (live-camera.web.tsx) tự cài bằng getUserMedia + MediaRecorder vì expo-camera web không quay được video.
 */
export { CameraView as LiveCamera } from "expo-camera";
