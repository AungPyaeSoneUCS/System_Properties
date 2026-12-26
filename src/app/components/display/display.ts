import { Component, OnDestroy, OnInit, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Telemetry, SystemSpecs } from '../../services/telemetry';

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

  specs = signal<SystemSpecs | null>(null);
  loading = signal<boolean>(true);

  async ngOnInit() {
    await this.refreshData();
    this.batteryTimer = setInterval(() => void this.refreshBattery(), 30000);
  }

  ngOnDestroy() {
    if (this.batteryTimer) clearInterval(this.batteryTimer);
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
