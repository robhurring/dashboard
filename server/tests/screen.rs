use dashboard::{app::serve_for_test, config::Config};
use serde_json::{Value, json};
use std::{path::Path, time::Duration};

#[tokio::test]
async fn screen_pushes_patch_named_sections_and_can_update_only_their_data() {
    // This binary has one test, so nothing else reads the environment during this write.
    unsafe { std::env::set_var("HOOKS_TOKEN", "screen-test"); }
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path();
    let module = Path::new(env!("CARGO_MANIFEST_DIR")).join("../modules/screen/module.lua");
    std::fs::create_dir_all(root.join("modules/screen")).unwrap();
    std::fs::copy(module, root.join("modules/screen/module.lua")).unwrap();
    std::fs::write(root.join("application.lua"), "return { instances = {} }").unwrap();
    let cfg = Config::from_lookup(|key| match key {
        "MODULES_DIR" => Some(root.join("modules").display().to_string()),
        "APPLICATION_FILE" => Some(root.join("application.lua").display().to_string()),
        "STATIC_DIR" => Some(root.display().to_string()),
        _ => None,
    }).unwrap();
    let server = serve_for_test(cfg).await.unwrap();
    for _ in 0..50 {
        if server.supervisor.instance("screen").await.and_then(|instance| instance.def()).is_some() { break; }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    let url = format!("http://{}/hooks/screen/push", server.addr);
    let client = reqwest::Client::new();
    let doc: Value = client.get(&url).send().await.unwrap().json().await.unwrap();
    assert_eq!(doc["auth"]["type"], "bearer");
    assert_eq!(client.post(&url).json(&doc["example"]).send().await.unwrap().status(), 401);
    let push = |body: Value| {
        let request = client.post(&url).bearer_auth("screen-test").json(&body);
        async move { request.send().await.unwrap().status() }
    };
    assert_eq!(push(doc["example"].clone()).await, 204);
    let sidebar = json!({ "template": "<Title text={data.headline} />", "data": { "headline": "Now" } });
    assert_eq!(push(json!({ "sidebar": sidebar })).await, 204);
    let state = server.hub.get("screen").await.unwrap().state;
    assert_eq!(state["sections"]["main"], doc["example"]["main"]);
    assert_eq!(state["sections"]["sidebar"], sidebar);
    assert_eq!(push(json!({ "sidebar": { "data": { "headline": "Next" } } })).await, 204);
    let state = server.hub.get("screen").await.unwrap().state;
    assert_eq!(state["sections"]["sidebar"]["template"], sidebar["template"]);
    assert_eq!(state["sections"]["sidebar"]["data"]["headline"], "Next");
    assert_eq!(push(json!({ "main": { "template": "", "data": {} }, "sidebar": { "data": [] } })).await, 500);
    assert_eq!(server.hub.get("screen").await.unwrap().state, state);
    assert_eq!(push(json!({ "sidebar": { "template": "", "data": {} } })).await, 204);
    assert_eq!(server.hub.get("screen").await.unwrap().state["sections"], doc["example"]);
}
