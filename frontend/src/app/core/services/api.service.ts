import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Accès HTTP à l'API Express, en promesses. Le JWT est ajouté par l'intercepteur. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private url = (p: string) => environment.apiUrl + p;

  get<T>(path: string) { return firstValueFrom(this.http.get<T>(this.url(path))); }
  post<T>(path: string, body: unknown = {}, headers?: Record<string, string>) {
    return firstValueFrom(this.http.post<T>(this.url(path), body, { headers: headers ? new HttpHeaders(headers) : undefined }));
  }
  put<T>(path: string, body: unknown) { return firstValueFrom(this.http.put<T>(this.url(path), body)); }
  patch<T>(path: string, body: unknown) { return firstValueFrom(this.http.patch<T>(this.url(path), body)); }
  delete<T>(path: string) { return firstValueFrom(this.http.delete<T>(this.url(path))); }
}
