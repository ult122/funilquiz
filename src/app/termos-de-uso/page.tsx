import type { Metadata } from "next";
import Link from "next/link";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";

export const metadata: Metadata = {
  title: "Termos de Uso | Quiz Viral",
  description: "Condições de uso da plataforma Quiz Viral para criação, publicação e resposta a quizzes.",
};

export default function TermsPage() {
  return (
    <LegalPageLayout title="Termos de Uso" updatedAt="11 de dezembro de 2026">
      <p>
        Estes Termos regulam o uso do Quiz Viral, uma plataforma para criar, personalizar, publicar e
        acompanhar quizzes. O serviço é operado por <strong>Renier Cardoso</strong>.
        Ao criar uma conta ou usar um quiz, você declara que leu estes Termos e a
        <Link className="font-medium text-[#242428] underline" href="/politica-de-privacidade"> Política de Privacidade</Link>.
        Contato: <a className="font-medium text-[#242428] underline" href="mailto:a4paredemkt@gmail.com">a4paredemkt@gmail.com</a>.
      </p>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">1. O serviço</h2>
        <p className="mt-2">
          O Quiz Viral oferece ferramentas para criar perguntas e fluxos, personalizar a aparência,
          publicar quizzes, coletar respostas e consultar análises. Recursos podem ser aprimorados,
          alterados ou temporariamente indisponibilizados para manutenção, segurança ou evolução do
          produto, preservados os direitos previstos na legislação aplicável.
        </p>
        <p className="mt-2">
          Nesta versão, o sistema não possui checkout ou cobrança de assinatura integrada. Se forem
          oferecidos planos pagos ou condições comerciais, os valores, o que está incluído e as regras
          de cancelamento serão informados antes da contratação.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">2. Conta e segurança</h2>
        <p className="mt-2">
          Para usar as áreas de criação, informe dados corretos e mantenha o acesso à conta protegido.
          O acesso pode ocorrer por e-mail e senha ou por autenticação Google. Você é responsável por
          atividades realizadas na sua conta e deve avisar o operador se suspeitar de uso indevido.
          Não compartilhe senhas nem códigos de recuperação.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">3. Responsabilidades de quem cria quizzes</h2>
        <p className="mt-2">Ao criar ou publicar um quiz, você se compromete a:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6">
          <li>usar o serviço de acordo com a lei e respeitar direitos de terceiros;</li>
          <li>ter autorização para usar textos, marcas, imagens e outros conteúdos enviados;</li>
          <li>informar aos participantes quem coleta as respostas, para que serão usadas e como exercer direitos de privacidade;</li>
          <li>definir e documentar a base legal adequada para coletar e usar respostas, solicitar consentimento quando necessário e atender solicitações relacionadas aos dados do seu quiz;</li>
          <li>evitar perguntas desnecessárias, dados sensíveis sem salvaguardas apropriadas e informações de crianças sem observar as exigências legais específicas;</li>
          <li>avisar os participantes sobre pixels ou ferramentas de publicidade configurados no quiz e configurar o consentimento de forma apropriada.</li>
        </ul>
        <p className="mt-3">
          O criador controla as perguntas, as respostas recebidas, os destinatários e os usos posteriores
          das respostas. O Quiz Viral fornece a infraestrutura e as ferramentas conforme as configurações
          selecionadas pelo criador.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">4. Conteúdo e arquivos</h2>
        <p className="mt-2">
          Você mantém os direitos que possui sobre o conteúdo que envia. Para operar o serviço, autoriza
          o Quiz Viral a armazenar, reproduzir tecnicamente, processar e exibir esse conteúdo aos públicos
          que você escolher, durante o uso do serviço. Essa autorização termina quando o conteúdo é
          removido, ressalvadas cópias técnicas temporárias e obrigações legais.
        </p>
        <p className="mt-2">
          Arquivos vinculados a quizzes publicados podem ser acessíveis por URL. Não envie documentos
          confidenciais ou arquivos que não queira tornar acessíveis a quem obtiver o link.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">5. Uso proibido</h2>
        <p className="mt-2">
          Não use o Quiz Viral para violar leis ou direitos, enviar conteúdo ilícito ou enganoso, coletar
          dados sem autorização adequada, distribuir malware, tentar acessar contas ou dados de terceiros,
          contornar limites de segurança ou prejudicar a disponibilidade do serviço. O operador poderá
          restringir conteúdo ou contas quando necessário para proteger pessoas, o serviço ou cumprir a lei,
          informando o usuário quando possível e sem limitar direitos legais.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">6. Propriedade intelectual</h2>
        <p className="mt-2">
          A plataforma, sua marca, interface e componentes pertencem ao Quiz Viral ou a seus licenciantes.
          Estes Termos concedem uma autorização limitada, não exclusiva e revogável para usar o serviço
          conforme sua finalidade. Nenhum direito sobre a plataforma é transferido ao usuário.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">7. Encerramento e dados</h2>
        <p className="mt-2">
          Você pode deixar de usar o serviço e solicitar o encerramento da conta pelo canal de contato.
          O operador também pode suspender ou encerrar o acesso por violação destes Termos, risco de
          segurança ou obrigação legal. A remoção dos dados seguirá a Política de Privacidade e as
          obrigações de retenção aplicáveis.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">8. Serviços de terceiros</h2>
        <p className="mt-2">
          Login, hospedagem, armazenamento, domínios e pixels podem depender de serviços de terceiros,
          cada qual sujeito aos seus próprios termos e políticas. O Quiz Viral não controla mudanças ou
          indisponibilidades desses serviços externos, mas buscará manter o funcionamento da plataforma
          conforme razoavelmente possível.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">9. Disposições gerais</h2>
        <p className="mt-2">
          Estes Termos são regidos pelas leis brasileiras, preservadas as normas obrigatórias de proteção
          ao consumidor e de proteção de dados. Se uma disposição for considerada inválida, as demais
          permanecem aplicáveis na medida permitida pela lei. Alterações serão publicadas nesta página,
          com a data de atualização.
        </p>
      </section>
    </LegalPageLayout>
  );
}
