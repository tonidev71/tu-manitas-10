
import { Component, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import emailjs from '@emailjs/browser';

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('tu-manitas-10');

  enviando = signal(false);
  estado = signal('');

  // Control del menú para móviles
  menuAbierto = signal(false);

  toggleMenu(): void {
    this.menuAbierto.update(abierto => !abierto);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  async enviarSolicitud(formulario: NgForm): Promise<void> {
    if (formulario.invalid || this.enviando()) {
      formulario.control.markAllAsTouched();
      return;
    }

    this.enviando.set(true);
    this.estado.set('');

    try {
      await emailjs.send(
        'service_qfmw9wn',
        'template_ks26nij',
        {
          nombre: formulario.value.nombre,
          telefono: formulario.value.telefono,
          localidad: formulario.value.localidad,
          email: formulario.value.email,
          servicio: formulario.value.servicio,
          mensaje: formulario.value.mensaje
        },
        { publicKey: 'wvzeKaSVaDcQyF44Y' }
      );

      this.estado.set(
        '¡Solicitud enviada correctamente! Me pondré en contacto contigo.'
      );

      formulario.resetForm();

    } catch (error) {
      console.error('Error al enviar:', error);

      this.estado.set(
        'No se ha podido enviar la solicitud. Inténtalo de nuevo.'
      );

    } finally {
      this.enviando.set(false);
    }
  }

  enviarPorWhatsApp(formulario: NgForm): void {
    if (formulario.invalid) {
      formulario.control.markAllAsTouched();
      return;
    }

    const datos = formulario.value;

    const mensaje = `
Hola, quiero solicitar un servicio de TU MANITAS 10.

Nombre: ${datos.nombre}
Teléfono: ${datos.telefono}
Localidad: ${datos.localidad}
Correo: ${datos.email}
Servicio: ${datos.servicio}

Descripción del trabajo:
${datos.mensaje}

Voy a adjuntar fotografías del trabajo.
    `;

    const url = `https://wa.me/34649241176?text=${encodeURIComponent(mensaje)}`;

    window.open(url, '_blank');
  }
}
