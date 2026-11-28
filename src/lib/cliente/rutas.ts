export const rutaApi = (nombre: string) => `/api/archivos/${nombre.split("/").map(encodeURIComponent).join("/")}`;
