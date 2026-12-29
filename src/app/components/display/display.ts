import { Component, OnDestroy, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Telemetry, SystemSpecs } from '../../services/telemetry';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

@Component({
  selector: 'app-display',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './display.html',
  styleUrl: './display.scss'
})
export class Display implements OnInit, OnDestroy {
  private telemetry = inject(Telemetry);
  private batteryTimer: ReturnType<typeof setInterval> | null = null;
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private beforeInstallHandler = (e: Event) => {
    e.preventDefault();
    this.deferredPrompt = e as BeforeInstallPromptEvent;
    this.installPrompt.set(true);
  };
  private installedHandler = () => {
    this.installed.set(true);
    this.installPrompt.set(false);
    this.deferredPrompt = null;
  };

  specs = signal<SystemSpecs | null>(null);
  loading = signal<boolean>(true);
  installPrompt = signal<boolean>(false);
  installed = signal<boolean>(false);

  async ngOnInit() {
    this.installed.set(window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true);
    window.addEventListener('beforeinstallprompt', this.beforeInstallHandler);
    window.addEventListener('appinstalled', this.installedHandler);
    await this.refreshData();
    this.batteryTimer = setInterval(() => void this.refreshBattery(), 30000);
  }

  ngOnDestroy() {
    if (this.batteryTimer) clearInterval(this.batteryTimer);
    window.removeEventListener('beforeinstallprompt', this.beforeInstallHandler);
    window.removeEventListener('appinstalled', this.installedHandler);
  }

  async installApp() {
    if (!this.deferredPrompt) return;
    await this.deferredPrompt.prompt();
    const choice = await this.deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      this.installPrompt.set(false);
    }
    this.deferredPrompt = null;
  }

  async refreshData() {
    this.loading.set(true);
    try {
      const data = await this.telemetry.getSystemSpecs();
      this.specs.set(data);
    } catch (err) {
      console.error('Failed to load telemetry', err);
    } finally {
      this.loading.set(false);
    }
  }

  private async refreshBattery() {
    const current = this.specs();
    if (!current) return;
    try {
      const battery = await this.telemetry.getBatterySpecs();
      this.specs.set({ ...current, battery });
    } catch (err) {
      console.error('Failed to sample battery', err);
    }
  }
}
