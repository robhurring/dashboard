use dashboard::{app::serve_for_test, config::Config};
use serde_json::{Value, json};
use std::{path::Path, time::Duration};

#[tokio::test]
async fn screen_instances_accept_layouts_and_data_only_updates_independently() {
    // This binary has one test, so nothing else reads the environment during this write.
    unsafe { std::env::set_var("HOOKS_TOKEN", "screen-test"); }
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path();
    let module = Path::new(env!("CARGO_MANIFEST_DIR")).join("../modules/screen/module.lua");
    std::fs::create_dir_all(root.join("modules/screen")).unwrap();
    std::fs::copy(module, root.join("modules/screen/module.lua")).unwrap();
    std::fs::write(root.join("application.lua"), r#"return { instances = { { id = "brief", module = "screen" }, { id = "screen:release" } } }"#).unwrap();
    let cfg = Config::from_lookup(|key| match key {
        "MODULES_DIR" => Some(root.join("modules").display().to_string()),
        "APPLICATION_FILE" => Some(root.join("application.lua").display().to_string()),
        "STATIC_DIR" => Some(root.display().to_string()),
        _ => None,
    }).unwrap();
    let server = serve_for_test(cfg).await.unwrap();
    for _ in 0..50 {
        if server.supervisor.instance("brief").await.and_then(|instance| instance.def()).is_some()
            && server.supervisor.instance("screen:release").await.and_then(|instance| instance.def()).is_some() { break; }
        tokio::time::sleep(Duration::from_millis(20)).await;
    }
    let url = format!("http://{}/instances/brief", server.addr);
    let client = reqwest::Client::new();
    let doc: Value = client.get(&url).send().await.unwrap().json().await.unwrap();
    assert_eq!(doc["path"], "/instances/brief");
    assert!(doc.get("module").is_none());
    assert!(doc["schema"]["x-dashboard-template"]["widgets"]["Clock"].is_string());
    assert_eq!(client.get(format!("http://{}/instances/screen", server.addr)).send().await.unwrap().status(), 404);
    let spec: Value = client.get(format!("http://{}/hooks/openapi.json", server.addr)).send().await.unwrap().json().await.unwrap();
    assert_eq!(spec["paths"]["/instances/brief"]["post"]["operationId"], "update_instance_brief");
    assert_eq!(doc["auth"]["type"], "bearer");
    assert_eq!(client.post(&url).json(&doc["example"]).send().await.unwrap().status(), 401);
    let push = |body: Value| {
        let request = client.post(&url).bearer_auth("screen-test").json(&body);
        async move { request.send().await.unwrap().status() }
    };
    assert_eq!(push(doc["example"].clone()).await, 204);
    assert_eq!(push(json!({ "data": { "heading": "Updated" } })).await, 204);
    let main = json!({ "template": doc["example"]["template"], "data": { "heading": "Updated" } });
    assert_eq!(push(json!({ "data": [] })).await, 500);
    assert_eq!(push(json!({ "data": {}, "layout": "<Row />" })).await, 500);
    let release = json!({ "template": "<Title text={data.headline} />", "data": { "headline": "Now" } });
    let release_url = format!("http://{}/hooks/screen:release/push", server.addr);
    assert_eq!(client.post(release_url).bearer_auth("screen-test").json(&release).send().await.unwrap().status(), 204);
    assert_eq!(server.hub.get("brief").await.unwrap().state, main);
    let batch: Value = client.post(format!("http://{}/instances", server.addr)).bearer_auth("screen-test")
        .json(&json!({ "brief": { "data": { "heading": "Batch" } }, "missing": { "data": {} } }))
        .send().await.unwrap().error_for_status().unwrap().json().await.unwrap();
    assert_eq!(batch["results"], json!({ "brief": 204, "missing": 404 }));
    assert_eq!(server.hub.get("brief").await.unwrap().state["data"]["heading"], "Batch");
    let template = "<Title text=\"Template only\" />";
    assert_eq!(push(json!({ "template": template })).await, 204);
    assert_eq!(server.hub.get("brief").await.unwrap().state, json!({ "template": template, "data": { "heading": "Batch" } }));
    let clear = json!({ "template": "", "data": {} });
    assert_eq!(push(clear.clone()).await, 204);
    assert_eq!(server.hub.get("brief").await.unwrap().state, clear);
    assert_eq!(server.hub.get("screen:release").await.unwrap().state, release);
}
