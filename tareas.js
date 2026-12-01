
"use strict";

// ==========================================
// CONEXION CON SUPABASE
// ==========================================

const SUPABASE_URL = "https://xekjiwnjzglxjabpsxfw.supabase.co";
const SUPABASE_KEY = "sb_publishable_s73EgysvzevBYiYz6DnbIQ_4YPx7QrT";

const supabaseHeaders = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json"
};

// ==========================================
// ELEMENTOS DEL DOCUMENTO
// ==========================================

const $ = (selector) => document.querySelector(selector);

const elements = {
  taskList: $("#task-list"),
  dialog: $("#task-dialog"),
  form: $("#task-form"),
  search: $("#search-input"),
  subjectFilter: $("#subject-filter"),
  priorityFilter: $("#priority-filter"),
  sortFilter: $("#sort-filter"),
  title: $("#page-title"),
  listTitle: $("#list-title"),
  listDescription: $("#list-description"),
  visibleCount: $("#visible-count"),
  toast: $("#toast"),
  error: $("#form-error")
};

const views = {
  dashboard: {
    page: "Panel principal",
    list: "Mis tareas",
    description: "Administra tus actividades escolares."
  },
  all: {
    page: "Todas las tareas",
    list: "Todas las tareas",
    description: "Consulta y administra tus actividades."
  },
  pending: {
    page: "Tareas pendientes",
    list: "Pendientes",
    description: "Estas actividades aún necesitan tu atención."
  },
  completed: {
    page: "Tareas completadas",
    list: "Completadas",
    description: "Consulta las actividades que has finalizado."
  }
};

let tasks = [];
let currentView = "dashboard";
let toastTimer;

// ==========================================
// ADAPTAR DATOS DE SUPABASE
// ==========================================

function adaptarTarea(row) {
  return {
    id: String(row.id),
    title: row.titulo,
    subject: row.materia,
    description: row.descripcion || "",
    date: row.fecha_entrega,
    priority: row.prioridad,
    status: row.estado,
    createdAt: new Date(row.created_at).getTime()
  };
}

// ==========================================
// CONSULTAR TAREAS
// ==========================================

async function cargarTareas() {
  try {
    const respuesta = await fetch(
      `${SUPABASE_URL}/rest/v1/tareas?select=*&order=created_at.desc`,
      {
        method: "GET",
        headers: supabaseHeaders
      }
    );

    if (!respuesta.ok) {
      const error = await respuesta.json();
      throw new Error(error.message || "No se pudieron consultar las tareas.");
    }

    const datos = await respuesta.json();
    tasks = datos.map(adaptarTarea);

    render();

  } catch (error) {
    console.error(error);
    notify(error.message);
  }
}

// ==========================================
// CREAR, ACTUALIZAR Y ELIMINAR
// ==========================================

async function enviarDatos(datos) {
  let url = `${SUPABASE_URL}/rest/v1/tareas`;
  let metodo = "";
  let cuerpo = null;

  const tarea = {
    titulo: datos.title,
    materia: datos.subject,
    descripcion: datos.description || "",
    fecha_entrega: datos.date,
    prioridad: datos.priority,
    estado: datos.status
  };

  if (datos.accion === "crear") {
    metodo = "POST";
    cuerpo = tarea;

  } else if (datos.accion === "actualizar") {
    metodo = "PATCH";
    url += `?id=eq.${encodeURIComponent(datos.id)}`;
    cuerpo = tarea;

  } else if (datos.accion === "eliminar") {
    metodo = "DELETE";
    url += `?id=eq.${encodeURIComponent(datos.id)}`;

  } else {
    throw new Error("Acción no reconocida.");
  }

  const respuesta = await fetch(url, {
    method: metodo,
    headers: {
      ...supabaseHeaders,
      Prefer: "return=minimal"
    },
    ...(cuerpo ? { body: JSON.stringify(cuerpo) } : {})
  });

  if (!respuesta.ok) {
    const error = await respuesta.json();
    throw new Error(error.message || "Ocurrió un error al guardar los datos.");
  }

  return { mensaje: "Operación realizada correctamente." };
}

// ==========================================
// FECHAS
// ==========================================

function todayString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric"
  }).format(date);
}

function isOverdue(task) {
  return task.status !== "Completada" && task.date < todayString();
}

// ==========================================
// NOTIFICACIONES
// ==========================================

function notify(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("show");

  toastTimer = setTimeout(() => {
    elements.toast.classList.remove("show");
  }, 2800);
}

// ==========================================
// SEGURIDAD DE TEXTO HTML
// ==========================================

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

// ==========================================
// ESTADISTICAS
// ==========================================

function updateStats() {
  const total = tasks.length;

  const completed = tasks.filter(
    (task) => task.status === "Completada"
  ).length;

  const pending = tasks.filter(
    (task) => task.status !== "Completada"
  ).length;

  const overdue = tasks.filter(isOverdue).length;

  const progress = total
    ? Math.round(completed / total * 100)
    : 0;

  $("#total-count").textContent = total;
  $("#pending-count").textContent = pending;
  $("#completed-count").textContent = completed;
  $("#overdue-count").textContent = overdue;
  $("#progress-label").textContent = `${progress}%`;
  $("#progress-bar").style.width = `${progress}%`;
  $("#progress-track").setAttribute("aria-valuenow", progress);
}

// ==========================================
// FILTRO DE MATERIAS
// ==========================================

function updateSubjectFilter() {
  const previous = elements.subjectFilter.value;

  const subjects = [...new Set(
    tasks.map((task) => task.subject.trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, "es"));

  elements.subjectFilter.replaceChildren(
    new Option("Todas las materias", "")
  );

  subjects.forEach((subject) => {
    elements.subjectFilter.add(new Option(subject, subject));
  });

  if (subjects.includes(previous)) {
    elements.subjectFilter.value = previous;
  }
}

// ==========================================
// FILTRAR Y ORDENAR TAREAS
// ==========================================

function getVisibleTasks() {
  const query = elements.search.value.trim().toLocaleLowerCase("es");
  const subject = elements.subjectFilter.value;
  const priority = elements.priorityFilter.value;
  const sort = elements.sortFilter.value;

  let result = tasks.filter((task) => {
    const matchesQuery = [
      task.title,
      task.subject,
      task.description || ""
    ].some((value) =>
      value.toLocaleLowerCase("es").includes(query)
    );

    const matchesSubject = !subject || task.subject === subject;
    const matchesPriority = !priority || task.priority === priority;

    let matchesView = true;

    if (currentView === "pending") {
      matchesView = task.status !== "Completada";
    } else if (currentView === "completed") {
      matchesView = task.status === "Completada";
    }

    return matchesQuery && matchesSubject &&
      matchesPriority && matchesView;
  });

  if (sort === "priority") {
    const weight = { Alta: 0, Media: 1, Baja: 2 };

    result.sort((a, b) =>
      weight[a.priority] - weight[b.priority] ||
      a.date.localeCompare(b.date)
    );
  } else if (sort === "created") {
    result.sort((a, b) =>
      (b.createdAt || 0) - (a.createdAt || 0)
    );
  } else {
    result.sort((a, b) =>
      a.date.localeCompare(b.date) ||
      ({ Alta: 0, Media: 1, Baja: 2 }[a.priority] -
       { Alta: 0, Media: 1, Baja: 2 }[b.priority])
    );
  }

  return result;
}

// ==========================================
// MOSTRAR TAREAS
// ==========================================

function renderTasks() {
  const visible = getVisibleTasks();

  elements.visibleCount.textContent =
    `${visible.length} ${visible.length === 1 ? "tarea" : "tareas"}`;

  if (visible.length === 0) {
    const hasFilters =
      elements.search.value ||
      elements.subjectFilter.value ||
      elements.priorityFilter.value;

    let message = "¡Todo listo para comenzar!";
    let description = "Agrega tu primera tarea y organiza tu tiempo.";

    if (currentView === "completed") {
      message = "Aún no hay tareas completadas";
      description = "Cuando termines una actividad, aparecerá aquí.";
    } else if (currentView === "pending") {
      message = "¡No tienes tareas pendientes!";
      description = "Disfruta tu avance o registra una nueva tarea.";
    } else if (hasFilters) {
      message = "No encontramos tareas";
      description = "Prueba con otros términos o cambia los filtros.";
    }

    elements.taskList.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon" aria-hidden="true">🌿</div>
        <h3>${message}</h3>
        <p>${description}</p>
        <button class="primary-btn" data-action="add">
          ＋ Nueva tarea
        </button>
      </div>
    `;

    return;
  }

  elements.taskList.innerHTML = visible.map((task) => {
    const priorityClass = {
      Alta: "priority-alta",
      Media: "priority-media",
      Baja: "priority-baja"
    }[task.priority];

    const statusClass = {
      Pendiente: "status-pendiente",
      "En proceso": "status-proceso",
      Completada: "status-completada"
    }[task.status];

    let dueLabel = `Entrega: ${formatDate(task.date)}`;

    if (isOverdue(task)) {
      dueLabel += " · Vencida";
    } else if (
      task.status !== "Completada" &&
      task.date === todayString()
    ) {
      dueLabel += " · ¡Hoy!";
    }

    const dueClass = isOverdue(task) ? "due-overdue" : "";

    return `
      <article class="task-card ${
        task.status === "Completada" ? "is-completed" : ""
      }">
        <input
          class="task-check"
          type="checkbox"
          data-action="toggle"
          data-id="${escapeHTML(task.id)}"
          aria-label="Completar ${escapeHTML(task.title)}"
          ${task.status === "Completada" ? "checked" : ""}
        >

        <div class="task-content">
          <h3 class="task-title">${escapeHTML(task.title)}</h3>

          ${
            task.description
              ? `<p class="task-description">${
                  escapeHTML(task.description)
                }</p>`
              : ""
          }

          <div class="task-meta">
            <span>${escapeHTML(task.subject)}</span>
            <span>·</span>
            <span class="${dueClass}">${escapeHTML(dueLabel)}</span>

            <span class="pill ${priorityClass}">
              ${escapeHTML(task.priority)}
            </span>

            <span class="pill ${statusClass}">
              ${escapeHTML(task.status)}
            </span>
          </div>
        </div>

        <div class="task-actions">
          <button class="icon-btn"
            data-action="edit"
            data-id="${escapeHTML(task.id)}"
            aria-label="Editar ${escapeHTML(task.title)}"
            title="Editar">✎</button>

          <button class="icon-btn delete"
            data-action="delete"
            data-id="${escapeHTML(task.id)}"
            aria-label="Eliminar ${escapeHTML(task.title)}"
            title="Eliminar">×</button>
        </div>
      </article>
    `;
  }).join("");
}

// ==========================================
// ACTUALIZAR INTERFAZ
// ==========================================

function render() {
  const view = views[currentView];

  elements.title.textContent = view.page;
  elements.listTitle.textContent = view.list;
  elements.listDescription.textContent = view.description;

  document.querySelectorAll(".nav-item").forEach((button) => {
    const active = button.dataset.view === currentView;

    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });

  updateStats();
  updateSubjectFilter();
  renderTasks();
}

// ==========================================
// FORMULARIO DE TAREAS
// ==========================================

function openNewTask() {
  elements.form.reset();

  $("#task-id").value = "";
  $("#dialog-title").textContent = "Nueva tarea";
  $("#save-btn").textContent = "Guardar tarea";
  $("#task-date").value = todayString();
  $("#task-priority").value = "Media";
  $("#task-status").value = "Pendiente";

  elements.error.textContent = "";
  elements.dialog.showModal();
  $("#task-title").focus();
}

function openEditTask(id) {
  const task = tasks.find((item) => String(item.id) === String(id));

  if (!task) return;

  $("#task-id").value = task.id;
  $("#task-title").value = task.title;
  $("#task-subject").value = task.subject;
  $("#task-description").value = task.description || "";
  $("#task-date").value = task.date;
  $("#task-priority").value = task.priority;
  $("#task-status").value = task.status;

  $("#dialog-title").textContent = "Editar tarea";
  $("#save-btn").textContent = "Guardar cambios";

  elements.error.textContent = "";
  elements.dialog.showModal();
  $("#task-title").focus();
}

// ==========================================
// GUARDAR FORMULARIO
// ==========================================

async function handleSubmit(event) {
  event.preventDefault();

  elements.error.textContent = "";

  if (!elements.form.reportValidity()) return;

  const id = $("#task-id").value;
  const title = $("#task-title").value.trim();
  const subject = $("#task-subject").value.trim();
  const description = $("#task-description").value.trim();
  const date = $("#task-date").value;
  const priority = $("#task-priority").value;
  const status = $("#task-status").value;

  if (!title || !subject || !date) {
    elements.error.textContent =
      "Completa el nombre, la materia y la fecha de entrega.";
    return;
  }

  const existente = tasks.find(
    (task) => String(task.id) === String(id)
  );

  try {
    await enviarDatos({
      accion: existente ? "actualizar" : "crear",
      id,
      title,
      subject,
      description,
      date,
      priority,
      status
    });

    elements.dialog.close();

    await cargarTareas();

    notify(
      existente
        ? "Tarea actualizada correctamente."
        : "¡Nueva tarea guardada!"
    );
  } catch (error) {
    elements.error.textContent = error.message;
  }
}

// ==========================================
// MARCAR TAREA COMO COMPLETADA
// ==========================================

async function toggleTask(id, checked) {
  const task = tasks.find(
    (item) => String(item.id) === String(id)
  );

  if (!task) return;

  try {
    await enviarDatos({
      accion: "actualizar",
      id: task.id,
      title: task.title,
      subject: task.subject,
      description: task.description,
      date: task.date,
      priority: task.priority,
      status: checked ? "Completada" : "Pendiente"
    });

    await cargarTareas();

    notify(
      checked
        ? "¡Tarea completada! 🎉"
        : "Tarea pendiente."
    );
  } catch (error) {
    notify(error.message);
    await cargarTareas();
  }
}

// ==========================================
// ELIMINAR TAREA
// ==========================================

async function deleteTask(id) {
  const task = tasks.find(
    (item) => String(item.id) === String(id)
  );

  if (!task) return;

  const confirmed = window.confirm(
    `¿Seguro que deseas eliminar "${task.title}"?`
  );

  if (!confirmed) return;

  try {
    await enviarDatos({
      accion: "eliminar",
      id: task.id
    });

    await cargarTareas();

    notify("Tarea eliminada.");
  } catch (error) {
    notify(error.message);
  }
}

// ==========================================
// EVENTOS DE NAVEGACION
// ==========================================

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    currentView = button.dataset.view;
    render();
  });
});

$("#add-task-btn").addEventListener("click", openNewTask);

$("#close-dialog").addEventListener("click", () => {
  elements.dialog.close();
});

$("#cancel-btn").addEventListener("click", () => {
  elements.dialog.close();
});

elements.form.addEventListener("submit", handleSubmit);

// ==========================================
// EVENTOS DE FILTROS
// ==========================================

elements.search.addEventListener("input", renderTasks);
elements.subjectFilter.addEventListener("change", renderTasks);
elements.priorityFilter.addEventListener("change", renderTasks);
elements.sortFilter.addEventListener("change", renderTasks);

// ==========================================
// EVENTOS DE LA LISTA
// ==========================================

elements.taskList.addEventListener("change", (event) => {
  const target = event.target;

  if (target.matches('[data-action="toggle"]')) {
    toggleTask(target.dataset.id, target.checked);
  }
});

elements.taskList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");

  if (!button) return;

  const { action, id } = button.dataset;

  if (action === "add") openNewTask();
  if (action === "edit") openEditTask(id);
  if (action === "delete") deleteTask(id);
});

// ==========================================
// FECHA ACTUAL
// ==========================================

$("#today-label").textContent = new Intl.DateTimeFormat("es-MX", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric"
}).format(new Date());

// ==========================================
// INICIAR APLICACION
// ==========================================

cargarTareas();
