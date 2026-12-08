
import { Component, signal, HostListener, OnInit, inject, PLATFORM_ID } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import emailjs from '@emailjs/browser';
import { supabase } from './supabase';

interface FotoTrabajo {
  nombre: string;
  url: string;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private platformId = inject(PLATFORM_ID);

  protected readonly title = signal('tu-manitas-10');

  enviando = signal(false);
  estado = signal('');
  menuAbierto = signal(false);

  instalacionDisponible = signal(false);
  aplicacionInstalada = signal(false);
  mostrarAyudaIphone = signal(false);

  // GALERÍA DE FOTOGRAFÍAS
  fotos = signal<FotoTrabajo[]>([]);
  cargandoFotos = signal(false);
  sesionActiva = signal(false);
  panelAdministrador = signal(false);
  correoAdmin = signal('');
  claveAdmin = signal('');
  estadoGaleria = signal('');
  subiendoFoto = signal(false);

  private eventoInstalacion: any = null;

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.comprobarInstalacion();
      this.iniciarGaleria();
    }
  }
  // INSTALACIÓN PWA

  @HostListener('window:beforeinstallprompt', ['$event'])
  guardarEventoInstalacion(evento: Event): void {
    evento.preventDefault();
    this.eventoInstalacion = evento;
    this.instalacionDisponible.set(true);
  }

  @HostListener('window:appinstalled')
  instalacionCompletada(): void {
    this.aplicacionInstalada.set(true);
    this.instalacionDisponible.set(false);
    this.mostrarAyudaIphone.set(false);
  }

  private comprobarInstalacion(): void {
    const navegador = navigator as any;

    const instalada =
      window.matchMedia('(display-mode: standalone)').matches ||
      navegador.standalone === true;

    this.aplicacionInstalada.set(instalada);

    const esApple =
      /iphone|ipad|ipod/i.test(navigator.userAgent);

    if (esApple && !instalada) {
      this.mostrarAyudaIphone.set(true);
    }
  }

  async instalarAplicacion(): Promise<void> {
    if (this.eventoInstalacion) {
      await this.eventoInstalacion.prompt();

      const resultado = await this.eventoInstalacion.userChoice;

      if (resultado.outcome === 'accepted') {
        this.aplicacionInstalada.set(true);
      }

      this.eventoInstalacion = null;
      this.instalacionDisponible.set(false);
      return;
    }

    if (this.mostrarAyudaIphone()) {
      return;
    }
  }

  // MENÚ

  toggleMenu(): void {
    this.menuAbierto.update(abierto => !abierto);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  // GALERÍA SUPABASE

  private async iniciarGaleria(): Promise<void> {
    const { data } = await supabase.auth.getSession();

    this.sesionActiva.set(!!data.session);

    supabase.auth.onAuthStateChange((_evento, sesion) => {
      this.sesionActiva.set(!!sesion);
    });

    await this.cargarFotos();
  }

  async cargarFotos(): Promise<void> {
    this.cargandoFotos.set(true);

    const { data, error } = await supabase.storage
      .from('fotos-trabajos')
      .list('', {
        limit: 100,
        sortBy: { column: 'created_at', order: 'desc' }
      });

    if (error) {
      console.error('Error al cargar fotografías:', error);
      this.estadoGaleria.set('No se han podido cargar las fotografías.');
      this.cargandoFotos.set(false);
      return;
    }

    const lista: FotoTrabajo[] = (data ?? [])
      .filter(archivo => archivo.name)
      .map(archivo => ({
        nombre: archivo.name,
        url: supabase.storage
          .from('fotos-trabajos')
          .getPublicUrl(archivo.name).data.publicUrl
      }));

    this.fotos.set(lista);
    this.cargandoFotos.set(false);
  }

  async iniciarSesionAdmin(): Promise<void> {
    this.estadoGaleria.set('');

    const { error } = await supabase.auth.signInWithPassword({
      email: this.correoAdmin(),
      password: this.claveAdmin()
    });

    if (error) {
      this.estadoGaleria.set(
        'No se ha podido iniciar sesión. Comprueba el correo y la contraseña.'
      );
      return;
    }

    this.sesionActiva.set(true);
    this.claveAdmin.set('');
    this.panelAdministrador.set(false);
    this.estadoGaleria.set('Sesión de administrador iniciada.');

    await this.cargarFotos();
  }

  async cerrarSesionAdmin(): Promise<void> {
    const { error } = await supabase.auth.signOut();

    if (error) {
      this.estadoGaleria.set('No se ha podido cerrar la sesión.');
      return;
    }

    this.sesionActiva.set(false);
    this.panelAdministrador.set(false);
    this.estadoGaleria.set('Has cerrado la sesión de administrador.');
  }

  async subirFoto(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];

    if (!archivo) return;

    if (!archivo.type.startsWith('image/')) {
      this.estadoGaleria.set('Selecciona un archivo de imagen.');
      input.value = '';
      return;
    }

    if (archivo.size > 8 * 1024 * 1024) {
      this.estadoGaleria.set('La fotografía no puede superar los 8 MB.');
      input.value = '';
      return;
    }

    this.subiendoFoto.set(true);
    this.estadoGaleria.set('');

    const nombreSeguro = archivo.name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9._-]/g, '-');

    const nombreArchivo = `${Date.now()}-${nombreSeguro}`;

    const { error } = await supabase.storage
      .from('fotos-trabajos')
      .upload(nombreArchivo, archivo, {
        contentType: archivo.type,
        upsert: false
      });

    this.subiendoFoto.set(false);
    input.value = '';

    if (error) {
      console.error('Error al subir fotografía:', error);
      this.estadoGaleria.set(
        'No se ha podido subir la fotografía. Comprueba los permisos.'
      );
      return;
    }

    this.estadoGaleria.set('¡Fotografía subida correctamente!');
    await this.cargarFotos();
  }

  async eliminarFoto(foto: FotoTrabajo): Promise<void> {
    if (!confirm('¿Seguro que quieres eliminar esta fotografía?')) {
      return;
    }

    const { error } = await supabase.storage
      .from('fotos-trabajos')
      .remove([foto.nombre]);

    if (error) {
      console.error('Error al eliminar fotografía:', error);
      this.estadoGaleria.set(
        'No se ha podido eliminar la fotografía. Comprueba los permisos.'
      );
      return;
    }

    this.estadoGaleria.set('Fotografía eliminada correctamente.');
    await this.cargarFotos();
  }

  // FORMULARIO EMAIL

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
