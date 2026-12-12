import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MotionService } from '../ui/motion.service';
import { ToasterComponent } from '../ui/toaster.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToasterComponent],
  template: '<router-outlet /><app-toaster />',
})
export class AppComponent {
  constructor() {
    inject(MotionService).init();
  }
}
