"""Run against an already-started MindStory server. No fixtures are stored."""
import argparse
import csv
import io
import json
import os
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--url", default="http://127.0.0.1:4173")
parser.add_argument("--screenshots", action="store_true")
args = parser.parse_args()
base_url = args.url.rstrip("/") + "/"
root = Path(__file__).resolve().parents[1]
chapter_names = ["Stillness", "Hidden Blossoms", "Changing Rivers", "Echoes of the Pond", "Garden Reunion"]


def click_button(page, label):
    page.get_by_role("button", name=label, exact=True).click()


def capture(page, filename, height=None):
    if not args.screenshots:
        return
    options = {"full_page": True} if height is None else {
        "clip": {"x": 0, "y": 0, "width": page.viewport_size["width"], "height": height}
    }
    page.evaluate("scrollTo(0, 0)")
    page.mouse.move(1, 1)
    page.screenshot(path=root / "assets" / filename, animations="disabled", **options)


def choose(page, stone, number=0, method="mouse"):
    if method == "keyboard":
        stone.focus()
        page.keyboard.press("Enter")
    elif method == "touch":
        stone.tap()
    else:
        stone.click(position={"x": 20 + (number * 13 % 62), "y": 24 + (number * 7 % 37)})


def ready(page):
    click_button(page, "Show board")
    page.locator(".stone").first.wait_for()
    page.wait_for_timeout(100)


def solution(page, chapter):
    if chapter in (0, 4):
        return [page.get_by_role("button", name=re.compile(r", ring$"))]
    if chapter == 3:
        marked = page.get_by_role("button", name=re.compile(", marked$"))
        expect(marked).to_have_count(3)
        names = [int(re.search(r"\d+", marked.nth(i).get_attribute("aria-label")).group()) for i in range(3)]
        expect(page.get_by_role("heading", name="Select the remembered positions")).to_be_visible()
        page.wait_for_timeout(100)
        return [page.get_by_role("button", name=f"Position {number}", exact=True) for number in names]
    cue = page.locator(".cue").inner_text().split("Cue: ", 1)[1]
    if chapter == 2:
        rule = page.get_by_role("heading", name=re.compile("^Match by ")).inner_text().split()[-1]
        texture, shape = cue.split()
        pattern = re.compile(f", {texture} " if rule == "texture" else f" {shape}$")
    else:
        pattern = re.compile(f", {cue}$")
    return [page.get_by_role("button", name=pattern)]


def export(page, label):
    with page.expect_download() as event:
        control = page.get_by_role("button", name=label, exact=True)
        if page.viewport_size["width"] < 500:
            control.tap()
        else:
            control.click()
    download = event.value
    content = download.path().read_text(encoding="utf-8")
    download.delete()
    return list(csv.DictReader(io.StringIO(content)))


with sync_playwright() as playwright:
    chrome = os.environ.get("MINDSTORY_CHROME")
    browser = playwright.chromium.launch(executable_path=chrome, args=["--disable-background-networking"])
    context = browser.new_context(viewport={"width": 1440, "height": 1050}, device_scale_factor=1.25, accept_downloads=True)
    requests = []
    errors = []

    def route_request(route):
        url = route.request.url
        if url.startswith(base_url):
            route.continue_()
        else:
            requests.append(url)
            route.abort()

    context.route("**/*", route_request)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base_url)
    expect(page.get_by_role("heading", name=re.compile("A Journey Through"))).to_be_visible()
    capture(page, "app-garden.png")
    page.get_by_role("link", name="Analytics", exact=True).click()
    expect(page.get_by_text("No eligible events recorded yet.").first).to_be_visible()
    assert page.get_by_role("button", name="Download event CSV").count() == 0
    page.get_by_role("link", name="Garden", exact=True).click()
    click_button(page, "Try a practice round")
    ready(page)
    page.locator(".stone").first.focus()
    page.keyboard.press("ArrowRight")
    choose(page, solution(page, 0)[0], method="keyboard")
    click_button(page, "Continue")
    ready(page)
    choose(page, solution(page, 0)[0])
    click_button(page, "Finish chapter")
    expect(page.get_by_role("heading", name="You finished the practice boards")).to_be_visible()
    click_button(page, "Chapter instructions")
    click_button(page, "Start chapter")

    for chapter, count in enumerate((6, 6, 7, 4, 6)):
        if chapter > 0:
            click_button(page, "Next chapter")
            click_button(page, "Start chapter")
        for trial in range(count):
            ready(page)
            if chapter == 0 and trial == 0:
                page.evaluate("window.dispatchEvent(new Event('blur'))")
                expect(page.get_by_role("heading", name="Board paused")).to_be_visible()
                page.evaluate("window.dispatchEvent(new Event('focus'))")
                click_button(page, "Replay board")
                page.wait_for_timeout(100)
                wrong = page.get_by_role("button", name=re.compile(r", plain$")).first
                choose(page, wrong)
                choose(page, page.get_by_role("button", name=re.compile(", selected incorrectly$")).first)
                page.set_viewport_size({"width": 1360, "height": 990})
                page.set_viewport_size({"width": 1440, "height": 1050})
            if chapter == 0 and trial == 1:
                click_button(page, "Garden map")
                page.get_by_role("button", name=re.compile("Begin journey")).click()
                click_button(page, "Start chapter")
                expect(page.get_by_text("Formal task · Board 2 of 6")).to_be_visible()
                ready(page)
            if chapter == 1 and trial == 0:
                page.wait_for_timeout(7500)
                expect(page.get_by_role("heading", name=re.compile("Time window ended"))).to_be_visible()
            else:
                if chapter == 2 and trial == 0:
                    capture(page, "app-task.png")
                for index, stone in enumerate(solution(page, chapter)):
                    choose(page, stone, number=trial + index)
                    if chapter == 3 and index < 2:
                        page.wait_for_timeout(130 + 65 * index)
            click_button(page, "Finish chapter" if trial == count - 1 else "Continue")
        expect(page.get_by_role("heading", name=f"You completed {chapter_names[chapter]}")).to_be_visible()
    click_button(page, "View session analytics")
    expect(page.get_by_text("5 / 5", exact=True)).to_be_visible()
    expect(page.locator("svg.chart")).to_have_count(3)
    page.set_viewport_size({"width": 1440, "height": 1330})
    capture(page, "app-analytics.png", height=1320)
    page.set_viewport_size({"width": 1440, "height": 1050})
    page.locator("summary", has_text="recorded events").click()
    expect(page.get_by_text("Events 1–50", exact=True)).to_be_visible()
    click_button(page, "Next 50")
    expect(page.get_by_text("Events 51–100", exact=True)).to_be_visible()
    assert page.evaluate("localStorage.length") == 0
    rows = export(page, "Download event CSV")
    tasks = export(page, "Download task CSV")
    assert len(tasks) == 5 and all(row["completed"] == "true" for row in tasks)
    assert sum(int(row["valid_trials"]) for row in tasks) == 29
    assert sum(int(row["omissions"]) for row in tasks) == 1
    assert {row["type"] for row in rows} >= {"encoding_onset", "stimulus_onset", "keyboard_select",
        "keyboard_navigation", "click", "correct_select", "incorrect_select", "repeat_select",
        "focus_lost", "focus_restored", "layout_resize", "trial_end"}
    keyboard = [row for row in rows if row["type"] == "keyboard_select"]
    assert keyboard and all(not row["x_rel"] and not row["y_rel"] for row in keyboard)
    assert any(row["board_width"] and row["type"] == "stimulus_onset" for row in rows)
    assert all(b["t_ms"] == "" or float(b["t_ms"]) >= float(a["t_ms"]) for a, b in zip(rows, rows[1:]))
    assert len({row["session_id"] for row in rows}) == 1
    assert any(row["valid"] == "false" and row["reason"] == "focus_lost" for row in rows)
    page.get_by_label("Save this session on this browser").check()
    expect(page.get_by_text("Current session saved on this browser.")).to_be_visible()
    page.reload()
    page.locator("#review-session").select_option(index=1)
    expect(page.get_by_text("5 / 5", exact=True)).to_be_visible()
    page.on("dialog", lambda dialog: dialog.accept())
    click_button(page, "Clear saved history")
    expect(page.get_by_text("Saved history cleared.")).to_be_visible()
    assert page.evaluate("localStorage.length") == 0
    page.evaluate("localStorage.setItem('mindstory.portfolio.sessions.v1', '{broken')")
    page.reload()
    expect(page.get_by_text(re.compile("Saved history is unavailable or damaged"))).to_be_visible()
    click_button(page, "Clear saved history")
    page.get_by_role("link", name="Garden", exact=True).click()
    click_button(page, "Accessibility")
    for label in ("Large text", "High contrast", "Reduce motion"):
        page.get_by_label(label).check()
    assert page.evaluate("['large','contrast','motion'].every(c => document.documentElement.classList.contains(c))")
    assert not requests and not errors, (requests, errors)
    context.close()

    mobile = browser.new_context(viewport={"width": 375, "height": 780}, is_mobile=True, has_touch=True,
                                 device_scale_factor=1, accept_downloads=True)
    mobile.route("**/*", route_request)
    touch = mobile.new_page()
    touch.on("pageerror", lambda error: errors.append(str(error)))
    touch.goto(base_url)
    assert touch.evaluate("document.documentElement.scrollWidth === innerWidth")
    click_button(touch, "Try a practice round")
    ready(touch)
    choose(touch, solution(touch, 0)[0], method="touch")
    click_button(touch, "Continue")
    ready(touch)
    choose(touch, solution(touch, 0)[0], method="touch")
    click_button(touch, "Finish chapter")
    touch.get_by_role("link", name="Analytics", exact=True).click()
    assert touch.evaluate("document.documentElement.scrollWidth === innerWidth")
    touch_rows = export(touch, "Download event CSV")
    assert any(row["input"] == "touch" and row["x_rel"] for row in touch_rows)
    assert not requests and not errors, (requests, errors)
    mobile.close()
    browser.close()

print("Chromium verified 5 chapters / 29 formal trials, practice, input modes, CSV, history, focus, responsive layout and analytics.")
