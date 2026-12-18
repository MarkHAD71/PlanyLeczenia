# HADENT – Plany leczenia (PWA) – uruchomienie

Aplikacja łączy **plan biologiczny** i **plan chirurgiczno-protetyczny**. Plany są zapisywane we wspólnej bazie zespołu (Supabase, serwery w UE), a pliki aplikacji leżą na GitHub Pages.

- **Opiekun** widzi tylko swoich pacjentów.
- **Koordynator** widzi wszystkich, przypisuje opiekunów, zarządza zespołem i usuwa plany.
- **Lekarz** widzi wszystkich i tworzy plany.

## 1. Baza danych (Supabase) – jednorazowo

1. Załóż konto na supabase.com, a potem **New project**. Jako region wybierz **Central EU (Frankfurt)** i zapisz hasło bazy.
2. W projekcie otwórz **SQL Editor → New query**, wklej całą zawartość pliku `supabase-schema.sql` i kliknij **Run**.
3. Otwórz **Authentication → Sign In / Providers**:
   - zostaw włączony tylko **Email**;
   - wyłącz **Allow new users to sign up**, żeby konta zakładał wyłącznie gabinet.
4. Otwórz **Authentication → Users → Add user → Create new user** i podaj e-mail oraz hasło koordynatora. Zaznacz **Auto Confirm User**.
5. Nadaj koordynatorowi rolę. W SQL Editor uruchom, podając jego e-mail:
   ```sql
   update public.profiles set role = 'koordynator', full_name = 'Imię Nazwisko'
     where id = (select id from auth.users where email = 'adres@hadent.pl');
   ```
6. Otwórz **Project Settings → API** i skopiuj **Project URL** oraz klucz **anon public**. Wpisz je do pliku `config.js`.
   - Klucza **service_role** nigdy nie wpisuj do plików aplikacji.
7. RODO: w Supabase podpisz umowę powierzenia przetwarzania danych (**DPA**, w ustawieniach organizacji: Legal / Documents). Dodaj Supabase do rejestru podmiotów przetwarzających.

## 2. Publikacja na GitHub Pages

1. Na GitHubie utwórz repozytorium, np. `hadent-plany`, i wgraj do niego wszystkie pliki z tego folderu, łącznie z uzupełnionym `config.js`.
2. Otwórz **Settings → Pages**. Wybierz **Source: Deploy from a branch**, gałąź `main` i folder `/ (root)`, potem **Save**.
3. Po 1–2 minutach aplikacja będzie dostępna pod adresem `https://<konto>.github.io/hadent-plany/`.

Repozytorium może być publiczne, bo zawiera tylko kod aplikacji. Dane pacjentów są wyłącznie w bazie i są dostępne dopiero po zalogowaniu.

## 3. Instalacja na urządzeniach

- **iPad / iPhone (Safari):** Udostępnij → Do ekranu początkowego.
- **Android / komputer (Chrome, Edge):** ikona instalacji w pasku adresu albo menu → Zainstaluj aplikację.

## 4. Zespół

- Nowa osoba: w Supabase wybierz **Authentication → Users → Add user** (e-mail, hasło, Auto Confirm). Następnie koordynator w zakładce **Zespół** wpisuje jej imię i nazwisko oraz wybiera rolę.
- Odejście z pracy: koordynator odznacza **Aktywne konto**, co od razu odbiera dostęp. Możesz też usunąć użytkownika w Supabase.
- Zmiana hasła: w Supabase wybierz **Authentication → Users → (osoba) → Reset password** albo ustaw nowe hasło.

## 5. Jak to działa na co dzień

- Lista **Pacjenci** pokazuje liczbę pacjentów w trakcie leczenia, średni postęp oraz postęp każdego pacjenta (wykonane zabiegi i następny krok). Koordynator widzi też zestawienie według opiekunów.
- Postęp liczy się z zakładki **Realizacja leczenia** w planie. Statusy „Wykonane” i „Umówione” aktualizują listę.
- Każda zmiana w planie zapisuje się w bazie automatycznie. Stan zapisu pokazuje pasek w lewym dolnym rogu.
- Bez internetu zmiany zostają na urządzeniu i wysyłają się same, gdy połączenie wróci.
- Jeśli dwie osoby edytują ten sam plan jednocześnie, zostaje wersja zapisana jako ostatnia.
- **Zakończ leczenie** przenosi pacjenta do filtra „Zakończone”.

## 6. Aktualizacja aplikacji

Podmień zmienione pliki w repozytorium. Urządzenia pobiorą nową wersję przy następnym uruchomieniu z internetem.
Jeśli zmieniasz pliki `bio.html` lub `proto.html`, w nowej wersji muszą zostać trzy linie `<script>` zaraz po `<title>`: `config.js`, `supabase.js` i `sync.js`.
