# Voice Scribe

A lightweight, voice-first consultation scribe prototype for Indian doctors. Voice Scribe runs entirely in the browser: speech recognition, speech synthesis, note editing, and the sample consultation do not need a backend or API key. Consultation data remains in memory for the current page session.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run dev
```

Open the URL printed by Vite. Microphone recording requires browser support for the Web Speech API and a secure context (localhost is supported). If speech recognition is unavailable or permission is denied, use the text input on the recording screen. Browser speech recognition may not reliably understand mixed-language speech; review the transcript and note before saving.

## Run with Docker

```sh
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000). The container serves the production build with nginx on port 3000.

## Demo

Choose **Try demo consultation** on the welcome screen. A sample consultation appears progressively as if it were being spoken, then becomes an editable note and prescription. The cough syrup's unspecified dose and duration must be acknowledged before confirmation. The demo runs without microphone access.

## Safety and privacy

- Patient consent is required before starting microphone recording.
- The prototype does not call an AI service or save data to a server or database.
- Medicine rows are extracted from recognized text using a small local parser; they are not a medical recommendation. Review every value. Missing dose or duration remains unspecified.
- A doctor must confirm the note before it is saved in the current in-memory session.
- Summary sharing uses the browser share sheet where available, with clipboard fallback.

## Stack

React, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, Web Speech API.
