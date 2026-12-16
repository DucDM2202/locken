import { File } from "expo-file-system";

/** Đính kèm file trên máy (uri từ camera/ghi âm) vào FormData để upload. Web: upload.web.ts */
export async function appendFile(form: FormData, field: string, uri: string, _filename: string) {
  form.append(field, new File(uri) as unknown as Blob);
}
