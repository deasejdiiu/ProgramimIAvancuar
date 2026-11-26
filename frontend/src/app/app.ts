import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { registerLocaleData } from '@angular/common';
import localeSq from '@angular/common/locales/sq';
import { FormsModule } from '@angular/forms';

registerLocaleData(localeSq);

interface Job {
  id: number;
  name: string;
  priority: number;
  description: string;
  status?: 'pending' | 'completed' | 'cancelled';
}

interface SchedulerState {
  pending: Job[];
  jobs: Job[];
  history: Job[];
  pending_count: number;
  completed_count: number;
  is_empty: boolean;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule, DatePipe],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  protected readonly today = new Date();
  private readonly http = inject(HttpClient);
  protected readonly activePage = signal<'panel' | 'tasks' | 'history'>('panel');
  protected readonly state = signal<SchedulerState>({ pending: [], jobs: [], history: [], pending_count: 0, completed_count: 0, is_empty: true });
  protected readonly activeFilter = signal<'all' | 'pending' | 'completed' | 'cancelled'>('all');
  protected readonly dialogOpen = signal(false);
  protected readonly toast = signal('');
  protected readonly error = signal('');
  protected name = '';
  protected description = '';
  protected priority = 3;
  private toastTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void { this.refresh(); }

  protected refresh(): void {
    this.http.get<SchedulerState>('/api/state').subscribe({
      next: (data) => this.state.set(data),
      error: () => this.notify('Nuk u lidh me serverin Python. Nise serverin në terminalin tjetër.'),
    });
  }

  protected addJob(): void {
    this.error.set('');
    this.http.post<{ job: Job }>('/api/jobs', { name: this.name, description: this.description, priority: Number(this.priority) }).subscribe({
      next: () => { this.name = ''; this.description = ''; this.priority = 3; this.dialogOpen.set(false); this.notify('Detyra u shtua në radhë.'); this.refresh(); },
      error: (response) => this.error.set(response.error?.error ?? 'Nuk u shtua detyra.'),
    });
  }

  protected processNext(): void {
    this.http.post<{ job: Job | null }>('/api/process', {}).subscribe({
      next: ({ job }) => { this.notify(job ? `U ekzekutua: ${job.name}` : 'Nuk ka detyra në pritje.'); this.refresh(); },
      error: () => this.notify('Nuk u ekzekutua detyra.'),
    });
  }

  protected cancel(job: Job): void {
    this.http.post('/api/cancel', { id: job.id }).subscribe({
      next: () => { this.notify('Detyra u anulua.'); this.refresh(); },
      error: () => this.notify('Detyra nuk mund të anulohej.'),
    });
  }

  protected priorityName(priority: number): string {
    return ({ 1: 'Urgjent', 2: 'I lartë', 3: 'Normal', 4: 'I ulët', 5: 'Kur të mundesh' } as Record<number, string>)[priority] ?? `Prioriteti ${priority}`;
  }

  protected filteredJobs(): Job[] {
    const filter = this.activeFilter();
    return filter === 'all' ? this.state().jobs : this.state().jobs.filter((job) => job.status === filter);
  }

  protected jobCount(filter: 'all' | 'pending' | 'completed' | 'cancelled'): number {
    return filter === 'all' ? this.state().jobs.length : this.state().jobs.filter((job) => job.status === filter).length;
  }

  protected statusName(status?: Job['status']): string {
    return ({ pending: 'Në pritje', completed: 'Përfunduar', cancelled: 'Anuluar' } as Record<string, string>)[status ?? 'pending'];
  }

  protected notify(message: string): void {
    this.toast.set(message);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(''), 2600);
  }

  protected setPage(page: 'panel' | 'tasks' | 'history'): void {
    this.activePage.set(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
