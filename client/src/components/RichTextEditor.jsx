import React, { useRef, useEffect, useState } from "react";
import { Button, Tooltip, Select, Space, message, Divider } from "antd";
import {
  BoldOutlined,
  ItalicOutlined,
  UnderlineOutlined,
  PictureOutlined,
  OrderedListOutlined,
  UnorderedListOutlined,
  ClearOutlined,
  LinkOutlined,
} from "@ant-design/icons";

const { Option } = Select;

function RichTextEditor({
  value,
  onChange,
  artifacts = [],
  figures = [],
  onUpload,
  placeholder = "请输入章节内容，可插入图片、排版、关联文物人物…",
}) {
  const editorRef = useRef(null);
  const lastEmitted = useRef(null);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const incoming = value || "";
    if (incoming !== lastEmitted.current && incoming !== el.innerHTML) {
      el.innerHTML = incoming;
      lastEmitted.current = incoming;
    }
  }, [value]);

  const emit = () => {
    const html = editorRef.current ? editorRef.current.innerHTML : "";
    lastEmitted.current = html;
    if (onChange) onChange(html);
  };

  const exec = (command, arg) => {
    editorRef.current && editorRef.current.focus();
    document.execCommand(command, false, arg);
    emit();
  };

  const formatBlock = (tag) => {
    exec("formatBlock", tag);
  };

  const insertHtml = (html) => {
    editorRef.current && editorRef.current.focus();
    document.execCommand("insertHTML", false, html);
    emit();
  };

  const handleInsertImageByUrl = () => {
    const url = window.prompt("请输入图片地址（URL）");
    if (url) {
      insertHtml(
        `<img src="${url}" alt="" style="max-width:100%;border-radius:8px;margin:8px 0;" />`,
      );
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!onUpload) {
      message.warning("未配置上传通道");
      return;
    }
    try {
      const data = await onUpload(file);
      const url = data && data.url ? data.url : data;
      insertHtml(
        `<img src="${url}" alt="" style="max-width:100%;border-radius:8px;margin:8px 0;" />`,
      );
    } catch (err) {
      message.error(err.message || "图片上传失败");
    } finally {
      e.target.value = "";
    }
  };

  const handleInsertLink = (type, id, label) => {
    if (!id) return;
    const display = label || (type === "artifact" ? "文物" : "人物");
    insertHtml(
      `<a class="rich-link" data-type="${type}" data-id="${id}" contenteditable="false" style="color:#c41e3a;text-decoration:underline;cursor:pointer;margin:0 2px;">${display}</a>&nbsp;`,
    );
  };

  const toolbarBtn = (icon, title, onClick) => (
    <Tooltip title={title}>
      <Button type="text" size="small" icon={icon} onClick={onClick} />
    </Tooltip>
  );

  return (
    <div
      style={{
        border: "1px solid #d9d9d9",
        borderRadius: 8,
        overflow: "hidden",
        background: "#fff",
      }}
    >
      <div
        style={{
          padding: "6px 8px",
          borderBottom: "1px solid #f0f0f0",
          background: "#fafafa",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 4,
        }}
      >
        <Space size={2}>
          {toolbarBtn(<BoldOutlined />, "加粗", () => exec("bold"))}
          {toolbarBtn(<ItalicOutlined />, "斜体", () => exec("italic"))}
          {toolbarBtn(<UnderlineOutlined />, "下划线", () => exec("underline"))}
        </Space>
        <Divider type="vertical" style={{ margin: "0 4px" }} />
        <Space size={2}>
          {toolbarBtn(
            <span style={{ fontWeight: 700 }}>H2</span>,
            "标题2",
            () => formatBlock("<h2>"),
          )}
          {toolbarBtn(
            <span style={{ fontWeight: 700 }}>H3</span>,
            "标题3",
            () => formatBlock("<h3>"),
          )}
          {toolbarBtn(<span style={{ fontWeight: 700 }}>P</span>, "正文", () =>
            formatBlock("<p>"),
          )}
          {toolbarBtn(
            <span style={{ fontWeight: 700, fontStyle: "italic" }}>“</span>,
            "引用",
            () => formatBlock("<blockquote>"),
          )}
        </Space>
        <Divider type="vertical" style={{ margin: "0 4px" }} />
        <Space size={2}>
          {toolbarBtn(<UnorderedListOutlined />, "无序列表", () =>
            formatBlock("<ul>"),
          )}
          {toolbarBtn(<OrderedListOutlined />, "有序列表", () =>
            formatBlock("<ol>"),
          )}
        </Space>
        <Divider type="vertical" style={{ margin: "0 4px" }} />
        <Space size={2}>
          {toolbarBtn(
            <PictureOutlined />,
            "插入图片（URL）",
            handleInsertImageByUrl,
          )}
          {onUpload && (
            <Tooltip title="上传图片">
              <Button
                type="text"
                size="small"
                icon={<PictureOutlined />}
                onClick={() =>
                  document.getElementById("rte-upload-input").click()
                }
              />
              <input
                id="rte-upload-input"
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleUpload}
              />
            </Tooltip>
          )}
          {toolbarBtn(<ClearOutlined />, "清除格式", () =>
            exec("removeFormat"),
          )}
        </Space>
        {((artifacts && artifacts.length) || (figures && figures.length)) >
          0 && (
          <>
            <Divider type="vertical" style={{ margin: "0 4px" }} />
            <Space size={6}>
              {artifacts.length > 0 && (
                <Select
                  size="small"
                  style={{ width: 130 }}
                  placeholder={
                    <span>
                      <LinkOutlined /> 关联文物
                    </span>
                  }
                  value={undefined}
                  onChange={(val) => {
                    const a = artifacts.find((x) => x.id === val);
                    handleInsertLink("artifact", val, a ? a.name : "文物");
                  }}
                  showSearch
                  optionFilterProp="children"
                >
                  {artifacts.map((a) => (
                    <Option key={a.id} value={a.id}>
                      {a.name}
                    </Option>
                  ))}
                </Select>
              )}
              {figures.length > 0 && (
                <Select
                  size="small"
                  style={{ width: 130 }}
                  placeholder={
                    <span>
                      <LinkOutlined /> 关联人物
                    </span>
                  }
                  value={undefined}
                  onChange={(val) => {
                    const f = figures.find((x) => x.id === val);
                    handleInsertLink("figure", val, f ? f.name : "人物");
                  }}
                  showSearch
                  optionFilterProp="children"
                >
                  {figures.map((f) => (
                    <Option key={f.id} value={f.id}>
                      {f.name}
                    </Option>
                  ))}
                </Select>
              )}
            </Space>
          </>
        )}
      </div>

      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={emit}
        onBlur={emit}
        data-placeholder={placeholder}
        style={{
          minHeight: 260,
          maxHeight: 520,
          overflowY: "auto",
          padding: "12px 16px",
          fontSize: 15,
          lineHeight: 1.8,
          outline: "none",
        }}
      />
      <style>{`
        .rich-content-editable:empty:before,
        [contenteditable][data-placeholder]:empty:before {
          content: attr(data-placeholder);
          color: #bfbfbf;
          pointer-events: none;
        }
        [contenteditable] h2 { font-size: 22px; margin: 12px 0 8px; }
        [contenteditable] h3 { font-size: 18px; margin: 10px 0 6px; }
        [contenteditable] blockquote {
          border-left: 4px solid #c41e3a;
          padding-left: 12px;
          color: #666;
          margin: 8px 0;
        }
        [contenteditable] img { max-width: 100%; }
      `}</style>
    </div>
  );
}

export default RichTextEditor;
