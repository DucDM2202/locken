/** Bản web: uri là blob:/data: URL, đọc thành Blob rồi gắn kèm tên file. */
export async function appendFile(form: FormData, field: string, uri: string, filename: string) {
  const blob = await (await fetch(uri)).blob();
  form.append(field, blob, filename);
}
