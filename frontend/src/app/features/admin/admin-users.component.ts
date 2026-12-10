import { Component, OnInit, computed, inject, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { AdminNavComponent } from './admin-nav.component';

/** Clients (route /admin/users) ou fournisseurs (route /admin/vendors, data.role = FOURNISSEUR). */
@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [DatePipe, TranslatePipe, StatusBadgeComponent, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th>{{ 'COMMON.NAME' | translate }}</th><th>{{ 'COMMON.EMAIL' | translate }}</th><th>{{ 'COMMON.PHONE' | translate }}</th>
          <th>{{ 'COMMON.CITY' | translate }}</th><th>{{ 'COMMON.DATE' | translate }}</th><th>{{ 'COMMON.STATUS' | translate }}</th><th>{{ 'COMMON.ACTIONS' | translate }}</th></tr></thead>
        <tbody>
          @for (u of list(); track u._id) {
            <tr>
              <td class="font-medium">{{ u.name }}</td>
              <td dir="ltr" class="text-start">{{ u.email }}</td>
              <td dir="ltr" class="text-start whitespace-nowrap">{{ u.phone }}</td>
              <td>{{ u.city }}</td>
              <td>{{ u.createdAt | date: 'dd/MM/yyyy' }}</td>
              <td><app-status-badge [status]="u.isBlocked ? 'BLOCKED' : (u.isApproved ? 'ACTIVE' : 'PENDING')" /></td>
              <td class="whitespace-nowrap">
                @if (!u.isApproved) { <button class="btn btn-sm me-2" (click)="data.updateUser(u._id, { isApproved: true })">{{ 'ADMIN.APPROVE' | translate }}</button> }
                @if (!u.isBlocked) { <button class="btn-danger" (click)="data.updateUser(u._id, { isBlocked: true })">{{ 'ADMIN.BLOCK' | translate }}</button> }
                @else { <button class="btn-outline btn-sm" (click)="data.updateUser(u._id, { isBlocked: false })">{{ 'ADMIN.UNBLOCK' | translate }}</button> }
              </td>
            </tr>
          } @empty { <tr><td colspan="7" class="text-center text-ink-mute py-8">{{ 'ADMIN.NOTHING' | translate }}</td></tr> }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class AdminUsersComponent implements OnInit {
  data = inject(DataService);
  role = input<string>('CLIENT');
  list = computed(() => this.data.users().filter(u => u.role === this.role()));
  ngOnInit() { this.data.loadUsers(); }
}
