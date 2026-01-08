# Appmaker CLI

## 機能

- [ ] プロンプト入力から Gherkin 仕様に落とし込む
- [ ] [WIP] Gherkin 仕様ファイル (.feature) から Playwright テストコードを生成
- [ ] 仕様(Gherkin+Playwright) を元にアプリ生成を実行

## Requirements

- ランタイム: Node.js
- 開発言語: TypeScript
- AI プロバイダ: Bedrock (Claude)

## 使用方法

**１つのフィーチャーファイルからテストを生成する**

```bash
gherkin-to-playwright generate ./examples/login.feature
```

**AI プロバイダをモックし、TODO コメントで置き換える**

```bash
gherkin-to-playwright generate ./examples/login.feature --provider=mock
```

**フィーチャーファイルのディレクトリからテストを生成する**

```bash
gherkin-to-playwright generate ./features/
```

**テストを出力するディレクトリを指定**

```bash
gherkin-to-playwright generate ./features/ --output ./e2e/tests
```

**BaseURL を指定する場合**

```bash
gherkin-to-playwright generate ./features/ --base-url http://localhost:3000
```

## 使用例

### Input: `login.feature`

```gherkin
Feature: User Login
  As a user
  I want to log in to the application
  So that I can access my account

  Background:
    Given the application is running
    And I am on the login page

  Scenario: Successful login with valid credentials
    Given I have a valid account with email "user@example.com"
    When I enter my email "user@example.com"
    And I enter my password "SecurePass123"
    And I click the "Login" button
    Then I should see the dashboard page
    And I should see a welcome message "Welcome back"
```

### Output: `user-login.spec.ts`

```typescript
import { test, expect } from "@playwright/test";

test.describe("User Login", () => {
  test.beforeEach(async ({ page }) => {
    // Given the application is running
    await page.goto("http://localhost:3000");

    // And I am on the login page
    await page.goto("http://localhost:3000/login");
  });

  test("Successful login with valid credentials", async ({ page }) => {
    // Given I have a valid account with email "user@example.com"
    // Note: Test assumes account exists in test database

    // When I enter my email "user@example.com"
    await page.getByLabel("Email").fill("user@example.com");

    // And I enter my password "SecurePass123"
    await page.getByLabel("Password").fill("SecurePass123");

    // And I click the "Login" button
    await page.getByRole("button", { name: "Login" }).click();

    // Then I should see the dashboard page
    await expect(page).toHaveURL(/.*dashboard/);

    // And I should see a welcome message "Welcome back"
    await expect(page.getByText("Welcome back")).toBeVisible();
  });
});
```

### モックを使用した場合の例

`npx gherkin-to-playwright generate ./features/add.feature -p mock`

**Input: `./features/add.feature`\***

```gherkin
Feature: Add a task
  As a user who wants to track work
  I want to add tasks
  So that I can manage my to-dos

  Scenario: 正常にタスクを追加する
    Given タスク一覧画面を開いている
    When "買い物に行く" と入力して追加ボタンを押す
    Then タスク一覧に "買い物に行く" が表示される

  Scenario: 空の入力でタスクを追加しようとする
    Given タスク一覧画面を開いている
    When 何も入力せずに追加ボタンを押す
    Then エラーメッセージ "タスク名を入力してください" が表示される

  Scenario: タスク追加時にレイアウトが安定している
    Given タスク一覧画面を開いている
    And 画面上部の位置を記録する
    When 複数のタスクを追加する
    Then 画面上部の位置が変わらない
```

**Output: `./tests/add-a-task.spec.ts`**

```typescript
import { test, expect } from "@playwright/test";

test.describe("Add a task", () => {
  test("正常にタスクを追加する", async ({ page }) => {
    // And タスク一覧画面を開いている
    // TODO: Implement this step
    // And "買い物に行く" と入力して追加ボタンを押す
    // TODO: Implement this step
    // And タスク一覧に "買い物に行く" が表示される
    // TODO: Implement this step
  });

  test("空の入力でタスクを追加しようとする", async ({ page }) => {
    // And タスク一覧画面を開いている
    // TODO: Implement this step
    // And 何も入力せずに追加ボタンを押す
    // TODO: Implement this step
    // And エラーメッセージ "タスク名を入力してください" が表示される
    // TODO: Implement this step
  });

  test("タスク追加時にレイアウトが安定している", async ({ page }) => {
    // And タスク一覧画面を開いている
    // TODO: Implement this step
    // And 画面上部の位置を記録する
    // TODO: Implement this step
    // And 複数のタスクを追加する
    // TODO: Implement this step
    // And 画面上部の位置が変わらない
    // TODO: Implement this step
  });
});
```

```bash
npx gherkin-to-playwright generate-app features/
```
