// Plantilla del correo que recibe el equipo cuando alguien escribe desde /about.
// Se renderiza en el servidor: Resend la acepta directamente en `react`.
// Los clientes de correo no cargan hojas de estilo ni variables CSS: todo va en línea.

import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";

export type ContactMessageEmailProps = { name: string; email: string; msg: string };

// Colores del tema (app/globals.css), copiados como literales.
const C = {
  bg: "#0a0a0f",
  bg2: "#0f0f18",
  ink: "#e6e9ff",
  inkDim: "#8a8fb5",
  inkFaint: "#4a4f70",
  cyan: "#00f5ff",
  magenta: "#ff006e",
  green: "#00ff88",
  line: "#1c3a44",
};

const MONO = '"JetBrains Mono", "Courier New", Courier, monospace';

export function ContactMessageEmail({ name, email, msg }: ContactMessageEmailProps) {
  return (
    <Html lang="es">
      <Head />
      <Preview>{`Mensaje de ${name} desde Arcade Vault`}</Preview>
      <Body style={{ margin: 0, padding: "32px 0", backgroundColor: C.bg, fontFamily: MONO }}>
        <Container
          style={{
            maxWidth: 560,
            margin: "0 auto",
            backgroundColor: C.bg2,
            border: `1px solid ${C.line}`,
            padding: "28px 28px 20px",
          }}
        >
          <Text style={{ margin: 0, fontSize: 11, letterSpacing: "0.24em", color: C.cyan }}>
            ▸ CONTACTO · ARCADE VAULT
          </Text>
          <Heading
            as="h1"
            style={{ margin: "10px 0 0", fontSize: 22, letterSpacing: "0.06em", color: C.ink, fontFamily: MONO }}
          >
            NUEVO MENSAJE
          </Heading>

          <Hr style={{ borderColor: C.line, margin: "20px 0" }} />

          <Section>
            <Text style={label}>NOMBRE</Text>
            <Text style={value}>{name}</Text>

            <Text style={label}>CORREO ELECTRÓNICO</Text>
            <Text style={value}>
              <Link href={`mailto:${email}`} style={{ color: C.cyan, textDecoration: "underline" }}>
                {email}
              </Link>
            </Text>

            <Text style={label}>MENSAJE</Text>
            <Text
              style={{
                ...value,
                whiteSpace: "pre-wrap",
                lineHeight: "1.7",
                padding: "14px 16px",
                backgroundColor: C.bg,
                borderLeft: `3px solid ${C.magenta}`,
              }}
            >
              {msg}
            </Text>
          </Section>

          <Hr style={{ borderColor: C.line, margin: "20px 0 12px" }} />

          <Text style={{ margin: 0, fontSize: 11, color: C.inkFaint, letterSpacing: "0.08em" }}>
            Responde a este correo para contestar directamente a{" "}
            <span style={{ color: C.green }}>{name}</span>.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const label = { margin: "16px 0 4px", fontSize: 10, letterSpacing: "0.16em", color: C.inkDim };
const value = { margin: 0, fontSize: 14, color: C.ink };

export default ContactMessageEmail;
