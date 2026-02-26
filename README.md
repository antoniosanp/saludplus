# SaludPlus API

API REST para la gestión de datos de saludPlus con soporte para migración de datos, gestión de médicos, reportes de recaudación e historial de pacientes.

## Requisitos Previos

- Node.js 18+
- PostgreSQL (puerto 5430)
- MongoDB (puerto 27019)

## Configuración

1. Instalar dependencias:
```bash
npm install
```

2. Configurar variables de entorno en `.env`:
```env
PORT=3000
DATABASE_URL=postgresql://saludPlusSql:123456@localhost:5430/saludPlus
MONGO_URI=mongodb://saludMongo:123456@localhost:27019
```

3. Iniciar el servidor:
```bash
npm start
# o
node server.js
```

El servidor estará disponible en `http://localhost:3000`

---

## Endpoints

### 1. Migración de Datos

#### POST /api/simulacro/migrate

Migra los datos del archivo CSV a las bases de datos PostgreSQL y MongoDB.

**Body (opcional):**
```json
{
  "clearBefore": true
}
```

**Respuesta exitosa (200):**
```json
{
  "ok": true,
  "message": "Migration completed successfully",
  "result": {
    "patients": 150,
    "doctors": 25,
    "insurances": 5,
    "appointments": 500,
    "histories": 150,
    "csvPath": "./simulation_saludplus_data.csv"
  }
}
```

**Respuesta de error (500):**
```json
{
  "ok": false,
  "error": "Error message description"
}
```

---

### 2. Gestión de Médicos

#### GET /api/doctors

Lista todos los médicos. Opcionalmente filtrar por especialidad.

**Query params (opcional):**
- `specialty` - Filtrar por especialidad (ej: Cardiology, Pediatrics)

**Respuesta (200):**
```json
{
  "ok": true,
  "doctors": [
    {
      "id": 1,
      "name": "Dr. Carlos Ruiz",
      "email": "c.ruiz@saludplus.com",
      "specialty": "Cardiology"
    }
  ]
}
```

**Ejemplo de uso:**
```bash
# Todos los médicos
curl http://localhost:3000/api/doctors

# Filtrar por especialidad
curl http://localhost:3000/api/doctors?specialty=Cardiology
```

---

#### GET /api/doctors/:id

Obtiene un médico por su ID.

**Respuesta exitosa (200):**
```json
{
  "ok": true,
  "doctor": {
    "id": 1,
    "name": "Dr. Carlos Ruiz",
    "email": "c.ruiz@saludplus.com",
    "specialty": "Cardiology",
    "createdAt": "2024-01-01T00:00:00Z"
  }
}
```

**Respuesta de error (404):**
```json
{
  "ok": false,
  "error": "Doctor not found"
}
```

---

#### PUT /api/doctors/:id

Actualiza la información de un médico. Los cambios se propagan automáticamente a los documentos de historial de pacientes en MongoDB.

**Body:**
```json
{
  "name": "Dr. Carlos Ruiz Updated",
  "email": "c.ruiz.new@saludplus.com",
  "specialty": "Cardiology"
}
```

**Respuesta exitosa (200):**
```json
{
  "ok": true,
  "message": "Doctor updated successfully",
  "doctor": {
    "id": 1,
    "name": "Dr. Carlos Ruiz Updated",
    "email": "c.ruiz.new@saludplus.com",
    "specialty": "Cardiology"
  }
}
```

**Respuestas de error:**
- 400: Faltan campos requeridos
- 404: Doctor no encontrado

**Ejemplo de uso:**
```bash
curl -X PUT http://localhost:3000/api/doctors/1 \
  -H "Content-Type: application/json" \
  -d '{"name": "Dr. Carlos Updated", "email": "c.ruiz@saludplus.com", "specialty": "Cardiology"}'
```

---

### 3. Reporte de Recaudación

#### GET /api/reports/revenue

Genera un reporte de recaudación con totales por seguro médico.

**Query params (opcional):**
- `startDate` - Fecha de inicio (formato: YYYY-MM-DD)
- `endDate` - Fecha de fin (formato: YYYY-MM-DD)

**Respuesta (200):**
```json
{
  "ok": true,
  "report": {
    "totalRevenue": 50000000,
    "byInsurance": [
      {
        "insuranceName": "ProteccionMedica",
        "totalAmount": 20000000,
        "appointmentCount": 150
      },
      {
        "insuranceName": "VidaPlus",
        "totalAmount": 18000000,
        "appointmentCount": 120
      },
      {
        "insuranceName": "SinSeguro",
        "totalAmount": 12000000,
        "appointmentCount": 80
      }
    ],
    "period": {
      "startDate": "2024-01-01",
      "endDate": "2024-12-31"
    }
  }
}
```

**Ejemplo de uso:**
```bash
# Reporte completo
curl http://localhost:3000/api/reports/revenue

# Filtrar por rango de fechas
curl "http://localhost:3000/api/reports/revenue?startDate=2024-01-01&endDate=2024-06-30"
```

---

### 4. Consulta de Historial de Paciente

#### GET /api/patients/:email/history

Obtiene el historial completo de citas de un paciente por su email.

**Respuesta exitosa (200):**
```json
{
  "ok": true,
  "patient": {
    "email": "valeria.g@mail.com",
    "name": "Valeria Gomez"
  },
  "appointments": [
    {
      "appointmentId": "APT-1001",
      "date": "2024-01-07",
      "doctorName": "Dr. Carlos Ruiz",
      "doctorEmail": "c.ruiz@saludplus.com",
      "specialty": "Cardiology",
      "treatmentCode": "TRT-007",
      "treatmentDescription": "Skin Treatment",
      "treatmentCost": 200000,
      "insuranceProvider": "ProteccionMedica",
      "coveragePercentage": 60,
      "amountPaid": 80000
    }
  ],
  "summary": {
    "totalAppointments": 5,
    "totalSpent": 500000,
    "mostFrequentSpecialty": "Cardiology"
  }
}
```

**Respuesta de error (404):**
```json
{
  "ok": false,
  "error": "Patient not found"
}
```

**Ejemplo de uso:**
```bash
curl http://localhost:3000/api/patients/valeria.g@mail.com/history
```

---

### 5. Endpoints Adicionales

#### GET /health

Verifica que el servidor esté funcionando.

```bash
curl http://localhost:3000/health
```

**Respuesta:**
```json
{
  "status": "OK",
  "message": "SaludPlus API is running"
}
```

---

## Arquitectura

- **PostgreSQL**: Almacena datos normalizados (doctores, pacientes, citas, seguros, especialidades, tratamientos)
- **MongoDB**: Almacena historiales de pacientes como documentos para lectura rápida

### Decisiones Arquitectónicas

1. **Migración**: Los datos se migran a ambas bases de datos para aprovechar las fortalezas de cada una.

2. **Consistencia SQL-NoSQL**: Cuando se actualiza un médico, los cambios se propagan automáticamente a los documentos de historial en MongoDB.

3. **Reportes**: Se calculan en PostgreSQL para garantizar precisión con operaciones ACID.

---

## Licencia

ISC

