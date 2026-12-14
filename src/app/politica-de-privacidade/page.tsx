import type { Metadata } from "next";
import { LegalPageLayout } from "@/components/legal/LegalPageLayout";

export const metadata: Metadata = {
  title: "Política de Privacidade | Quiz Viral",
  description: "Saiba como o Quiz Viral trata dados pessoais ao oferecer a plataforma de criação de quizzes.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageLayout title="Política de Privacidade" updatedAt="11 de dezembro de 2026">
      <p>
        Esta Política explica como o Quiz Viral trata dados pessoais quando você cria uma conta,
        administra quizzes ou responde a um quiz publicado na plataforma. O responsável pela
        operação do Quiz Viral é <strong>Renier Cardoso</strong>.
        Para assuntos de privacidade, entre em contato pelo e-mail{" "}
        <a className="font-medium text-[#242428] underline" href="mailto:a4paredemkt@gmail.com">a4paredemkt@gmail.com</a>.
      </p>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">1. Papéis e responsabilidades</h2>
        <p className="mt-2">
          Para os dados usados na criação e administração da conta, o operador do Quiz Viral define
          as finalidades e os meios do tratamento. Quando um cliente publica um quiz e decide quais
          perguntas fazer e como usar as respostas, esse cliente é normalmente o responsável pelas
          respostas dos participantes; o Quiz Viral as hospeda e as processa para disponibilizar o
          quiz, salvamento de respostas e análises. O aviso de privacidade do criador também deve ser
          consultado antes de responder a um quiz.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">2. Dados tratados</h2>
        <ul className="mt-2 list-disc space-y-2 pl-6">
          <li>Dados de conta: nome, e-mail, credenciais de autenticação e, no login Google, dados básicos de perfil compartilhados pelo Google, como nome, e-mail e foto, quando disponibilizados.</li>
          <li>Dados de quizzes e respostas: conteúdo que criadores inserem, respostas fornecidas pelos participantes e, conforme as perguntas, nome, e-mail, telefone, texto livre, escolhas e outras informações informadas voluntariamente.</li>
          <li>Dados técnicos e de origem: navegador informado na requisição, página de referência, parâmetros UTM, horários de início, atividade e conclusão, além do registro de consentimento quando o quiz o solicita.</li>
          <li>Dados de segurança: identificadores derivados criptograficamente de informações de rede para limitar abuso e proteger as rotas públicas. A infraestrutura de hospedagem e autenticação também pode manter registros técnicos próprios.</li>
          <li>Arquivos: imagens e vídeos que o criador envia para personalizar quizzes.</li>
        </ul>
        <p className="mt-3">
          O Quiz Viral não solicita categorias específicas de dados sensíveis por padrão. Como os
          criadores podem escrever perguntas livres, eles devem evitar pedir dados sensíveis ou de
          crianças sem avaliar previamente a necessidade, a base legal e as salvaguardas aplicáveis.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">3. Finalidades</h2>
        <p className="mt-2">
          Usamos dados para criar e proteger contas, autenticar usuários, fornecer o editor e a
          publicação de quizzes, salvar e apresentar respostas ao criador, exibir análises, atender
          solicitações, manter a segurança e cumprir obrigações legais. A base aplicável depende do
          contexto e pode incluir execução do serviço solicitado, cumprimento de obrigação legal,
          exercício regular de direitos, legítimo interesse com respeito aos direitos das pessoas e,
          quando necessário, consentimento.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">4. Compartilhamento e fornecedores</h2>
        <p className="mt-2">
          Os dados podem ser processados por fornecedores necessários para operar o serviço, incluindo
          Supabase (autenticação, banco de dados e armazenamento) e Vercel (hospedagem e domínios).
          No login Google, o Google participa da autenticação e fornece os dados básicos autorizados.
          Os criadores de quizzes têm acesso às respostas dos seus próprios quizzes para as finalidades
          configuradas por eles.
        </p>
        <p className="mt-2">
          Um criador também pode configurar Pixel da Meta ou Google Ads em um quiz. Nesses casos,
          scripts desses fornecedores podem receber eventos de visualização ou conclusão. O carregamento
          depende da configuração feita pelo criador e das opções de consentimento daquele quiz; consulte
          o aviso apresentado no próprio quiz e as políticas desses fornecedores. Os serviços de
          infraestrutura podem tratar dados em outros países, conforme a região e as condições dos
          fornecedores.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">5. Imagens e conteúdo público</h2>
        <p className="mt-2">
          Imagens enviadas para quizzes ficam em armazenamento destinado à exibição por URL. Quizzes
          publicados e seus arquivos associados podem ser acessados por pessoas que tenham o endereço
          ou o link público. Não envie documentos, imagens confidenciais ou dados pessoais que não devam
          ser divulgados nesse armazenamento.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">6. Retenção e exclusão</h2>
        <p className="mt-2">
          Mantemos dados pelo tempo necessário para operar a conta e os quizzes, atender às finalidades
          descritas e cumprir obrigações legais. Criadores podem excluir respostas e quizzes pelos
          recursos disponíveis; a exclusão permanente de uma conta remove os dados associados conforme
          o procedimento administrativo da plataforma. Cópias técnicas podem permanecer por períodos
          limitados nos sistemas de backup dos fornecedores.
        </p>
        <p className="mt-2">
          O prazo de retenção configurável em um quiz não executa, nesta versão, a exclusão automática
          das respostas. O criador deve administrar a exclusão pelos recursos disponíveis ou solicitar
          apoio pelo canal de contato acima.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">7. Cookies e autenticação</h2>
        <p className="mt-2">
          Usamos cookies essenciais gerenciados pelo Supabase para manter a sessão de autenticação e
          completar fluxos seguros de login e recuperação de senha. O login Google também depende dos
          recursos de autenticação do Google. Atualmente, o site não tem um banner ou painel geral de
          preferências de cookies.
        </p>
        <p className="mt-2">
          Ao responder a um quiz, o navegador também pode usar o armazenamento local (localStorage) para
          manter temporariamente um rascunho das respostas e um identificador de retomada, permitindo
          recuperar uma participação interrompida no mesmo navegador. A pessoa pode apagar esses dados
          nas configurações do navegador; apagar os dados locais não exclui as respostas já enviadas ao
          servidor.
        </p>
        <p className="mt-2">
          Criadores podem configurar Pixel da Meta ou Google Ads. Esses scripts podem usar cookies ou
          tecnologias semelhantes próprias dos respectivos fornecedores. No Quiz Viral, eles só carregam
          nos quizzes em que foram configurados; quando o criador ativa a exigência de consentimento do
          quiz, aguardam o aceite do participante. A plataforma não oferece um gerenciador global para
          esses pixels.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">8. Seus direitos e contato</h2>
        <p className="mt-2">
          Você pode solicitar confirmação e acesso aos dados, correção, informação sobre compartilhamento,
          portabilidade quando aplicável, anonimização, bloqueio ou eliminação nos casos previstos em lei,
          além de revogar consentimentos quando essa for a base do tratamento. Se sua solicitação se referir
          às respostas de um quiz, procure primeiro o criador indicado naquele quiz; você também pode usar
          o canal do Quiz Viral para encaminhar uma solicitação relacionada à plataforma.
        </p>
        <p className="mt-2">
          Canal de privacidade: <a className="font-medium text-[#242428] underline" href="mailto:a4paredemkt@gmail.com">a4paredemkt@gmail.com</a>. Para proteger a conta e os
          dados, poderemos solicitar informações razoáveis para confirmar sua identidade antes de atender
          uma solicitação.
        </p>
      </section>

      <section>
        <h2 className="text-xl font-semibold tracking-tight text-[#242428]">9. Atualizações</h2>
        <p className="mt-2">
          Podemos atualizar esta Política para refletir mudanças no serviço ou nas práticas de tratamento.
          A versão vigente será publicada nesta página com sua data de atualização.
        </p>
      </section>
    </LegalPageLayout>
  );
}
