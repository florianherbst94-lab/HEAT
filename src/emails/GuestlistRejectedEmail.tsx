import * as React from 'react';
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
  Tailwind,
} from '@react-email/components';

interface Props {
  firstName: string;
  eventName: string;
}

export const GuestlistRejectedEmail = ({
  firstName = 'Gast',
  eventName = 'HEAT',
}: Props) => {
  return (
    <Html>
      <Head />
      <Preview>Update zu deiner Gästelisten-Anfrage für {eventName}</Preview>
      <Tailwind
        config={{
          theme: {
            extend: {
              colors: {
                heatRed: '#ff2a2a',
                heatBlack: '#0a0a0a',
                heatAnthracite: '#111111',
                heatChrome: '#8b8b8b',
                heatChromeDark: '#2c2c2c',
              },
              fontFamily: {
                sans: ['Inter', 'sans-serif'],
                display: ['Playfair Display', 'serif'],
              },
            },
          },
        }}
      >
        <Body className="bg-heatBlack text-white font-sans m-0 p-4">
          <Container className="bg-heatAnthracite border border-heatChromeDark p-6 mx-auto max-w-[600px] mt-8 mb-8 rounded-sm">
            <Section className="text-center mb-8 border-b border-heatChromeDark pb-6">
              <Text className="text-4xl font-display text-heatRed font-bold tracking-widest uppercase m-0 flex items-center justify-center gap-2">
                H<span style={{ fontSize: '1.2em' }}>♥</span>AT
              </Text>
            </Section>

            <Heading className="text-2xl font-bold font-display text-white mb-4 uppercase tracking-widest text-center">
              Update zur Gästeliste
            </Heading>
            
            <Text className="text-heatChrome text-base leading-relaxed text-center mb-6">
              Hallo {firstName},
            </Text>
            
            <Text className="text-heatChrome text-base leading-relaxed text-center mb-6">
              leider können wir deine Anfrage für die Gästeliste für <strong>{eventName}</strong> dieses Mal nicht bestätigen, da wir bereits vollständig ausgebucht sind oder unsere Kapazitätsgrenzen erreicht haben.
            </Text>

            <Text className="text-heatChrome text-base leading-relaxed text-center mb-6">
              Wir hoffen, dich bei einem unserer nächsten Events begrüßen zu dürfen!
            </Text>

            <Section className="text-center mt-12 border-t border-heatChromeDark pt-8">
              <Text className="text-heatChrome text-sm mb-4">
                Dress up. Show up. Feel the Heat.
              </Text>
              <Link href="https://heatdresden.de" className="text-heatRed text-sm font-bold uppercase tracking-wider">
                heatdresden.de
              </Link>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
};

export default GuestlistRejectedEmail;
