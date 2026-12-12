import { HttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';  // For *ngIf and *ngFor
import { Router } from '@angular/router';
import { environment } from '../../environment/environment';
import { ToastService } from '../../ui/toast';
import { inject } from '@angular/core';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule,CommonModule],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css'
})
export class RegisterComponent {
productForm: FormGroup
private toast = inject(ToastService);
 constructor(private fb: FormBuilder, private http: HttpClient  ,private router: Router) {
    this.productForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', Validators.required],
      // category: ['', Validators.required],
      password: ['', Validators.required],
      address: ['', Validators.required],
      // image: [''],
    });
  }

onSubmit() {
    
    if (this.productForm.valid) {
      const productData = this.productForm.value;
      console.log('Submitting product:', productData);

      this.http.post(`${environment.apiUrl}/user/create`, productData)
.subscribe({
        next: () => {
          this.toast.success('The account is ready.', { title: 'Account created' });
          this.productForm.reset();
          this.router.navigate(['/admin']); // redirect to admin

        },
        error: (err) => {
          console.error('Error creating user:', err);
          this.toast.error(err?.error?.message || 'We couldn’t create that account. Check the details and try again.');
        },
      });
    }
  }

}
