import React, { useState, useEffect } from "react";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  message,
  Tag,
  Popconfirm,
  Image,
  Typography,
  Switch,
  List,
  Row,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Spin,
  Divider,
} from "antd";
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  UploadOutlined,
  HistoryOutlined,
  EyeOutlined,
  RetweetOutlined,
  DiffOutlined,
  PictureOutlined,
  ScheduleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import Tooltip from "antd/es/tooltip";
import { adminApi } from "../../api/index.js";
import {
  formatDate,
  formatDateTime,
  formatNumber,
  toBackendDateTime,
  diffLines,
} from "../../utils/helpers.js";
import RichTextEditor from "../../components/RichTextEditor.jsx";

const { TextArea } = Input;
const { Option } = Select;
const { Text, Paragraph } = Typography;

function ChapterManage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState([]);
  const [storylines, setStorylines] = useState([]);
  const [artifacts, setArtifacts] = useState([]);
  const [figures, setFigures] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form] = Form.useForm();
  const [imageList, setImageList] = useState([]);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const [versionDrawerOpen, setVersionDrawerOpen] = useState(false);
  const [versionChapter, setVersionChapter] = useState(null);
  const [versions, setVersions] = useState([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [viewVersion, setViewVersion] = useState(null);
  const [compareVersion, setCompareVersion] = useState(null);
  const [compareBase, setCompareBase] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [chapters, sls, arts, figs] = await Promise.all([
        adminApi.getChapters(),
        adminApi.getStorylines(),
        adminApi.getArtifacts(),
        adminApi.getFigures(),
      ]);
      setData(chapters);
      setStorylines(sls);
      setArtifacts(arts);
      setFigures(figs);
    } catch (err) {
      message.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingItem(null);
    form.resetFields();
    form.setFieldsValue({ status: "draft", sortOrder: 0 });
    setImageList([]);
    setModalOpen(true);
  };

  const handleEdit = async (item) => {
    try {
      setEditingItem(item);
      const detail = await adminApi.getChapter(item.id);
      form.setFieldsValue({
        storylineId: detail.storyline_id,
        title: detail.title,
        date: detail.date,
        content: detail.content || "",
        videoUrl: detail.video_url,
        sortOrder: detail.sort_order,
        status: detail.status,
        artifacts: detail.artifacts || [],
        figures: detail.figures || [],
        publishAt: detail.publish_at || null,
        unpublishAt: detail.unpublish_at || null,
        editorNote: "",
      });
      setImageList(detail.images || []);
      setModalOpen(true);
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    try {
      await adminApi.deleteChapter(id);
      message.success("删除成功");
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleStatusChange = async (id, checked) => {
    try {
      await adminApi.updateChapterStatus(id, checked ? "published" : "draft");
      message.success("状态更新成功");
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleSubmit = async (values) => {
    try {
      setSaving(true);
      const submitData = {
        ...values,
        images: imageList,
        publishAt: values.publishAt || null,
        unpublishAt: values.unpublishAt || null,
        editorNote: values.editorNote || "",
      };
      if (editingItem) {
        await adminApi.updateChapter(editingItem.id, submitData);
        message.success("更新成功，已生成新版本");
      } else {
        await adminApi.createChapter(submitData);
        message.success("创建成功，已生成初始版本");
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      message.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const addImage = () => {
    if (newImageUrl && !imageList.includes(newImageUrl)) {
      setImageList([...imageList, newImageUrl]);
      setNewImageUrl("");
    }
  };

  const removeImage = (index) => {
    setImageList(imageList.filter((_, i) => i !== index));
  };

  const uploadImage = async (file) => {
    const res = await adminApi.uploadImage(file);
    return res;
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const res = await adminApi.uploadImage(file);
      const url = res && res.url ? res.url : res;
      setImageList((prev) => [...prev, url]);
      message.success("图片已上传");
    } catch (err) {
      message.error(err.message || "图片上传失败");
    } finally {
      e.target.value = "";
    }
  };

  const openVersionDrawer = async (record) => {
    setVersionChapter(record);
    setVersionDrawerOpen(true);
    setVersions([]);
    try {
      setVersionsLoading(true);
      const list = await adminApi.listChapterVersions(record.id);
      setVersions(list);
    } catch (err) {
      message.error(err.message);
    } finally {
      setVersionsLoading(false);
    }
  };

  const reloadVersions = async () => {
    if (!versionChapter) return;
    try {
      setVersionsLoading(true);
      const list = await adminApi.listChapterVersions(versionChapter.id);
      setVersions(list);
    } catch (err) {
      message.error(err.message);
    } finally {
      setVersionsLoading(false);
    }
  };

  const handleViewVersion = async (versionId) => {
    try {
      const v = await adminApi.getChapterVersion(versionChapter.id, versionId);
      setViewVersion(v);
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleCompareVersion = async (versionId) => {
    try {
      const [v, current] = await Promise.all([
        adminApi.getChapterVersion(versionChapter.id, versionId),
        adminApi.getChapter(versionChapter.id),
      ]);
      setCompareVersion(v);
      setCompareBase({ content: current.content || "", title: current.title });
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleRollback = async (versionId, versionNo) => {
    try {
      await adminApi.rollbackChapterVersion(versionChapter.id, versionId);
      message.success(`已回退到版本 v${versionNo}`);
      reloadVersions();
      loadData();
    } catch (err) {
      message.error(err.message);
    }
  };

  const handleDeleteVersion = async (versionId) => {
    try {
      await adminApi.deleteChapterVersion(versionChapter.id, versionId);
      message.success("版本已删除");
      reloadVersions();
    } catch (err) {
      message.error(err.message);
    }
  };

  const diff =
    compareVersion && compareBase
      ? diffLines(
          (compareBase.content || "").replace(/<[^>]+>/g, ""),
          (compareVersion.content || "").replace(/<[^>]+>/g, ""),
        )
      : [];

  const columns = [
    {
      title: "标题与内容",
      dataIndex: "title",
      key: "title_content",
      width: 280,
      fixed: "left",
      ellipsis: true,
      render: (text, record) => (
        <div style={{ minWidth: 0 }}>
          <Tooltip title={text} placement="topLeft">
            <Text strong style={{ display: "block", marginBottom: 4 }}>
              {text}
            </Text>
          </Tooltip>
          <div style={{ marginBottom: 4 }}>
            <Tag color="blue" style={{ fontSize: 11 }}>
              {record.storyline_title}
            </Tag>
            <Tag color="purple" style={{ fontSize: 11 }}>
              编辑 {record.edit_count || 0} 次
            </Tag>
          </div>
        </div>
      ),
    },
    {
      title: "日期",
      dataIndex: "date",
      key: "date",
      width: 120,
      align: "center",
      render: (v) => formatDate(v),
    },
    {
      title: "定时上下架",
      key: "schedule",
      width: 200,
      align: "center",
      render: (_, record) => {
        const pub = record.publish_at;
        const unpub = record.unpublish_at;
        if (!pub && !unpub) return <Text type="secondary">未设定</Text>;
        return (
          <div style={{ fontSize: 12, lineHeight: 1.6 }}>
            {pub && (
              <div>
                <Tag color="green" style={{ fontSize: 11 }}>
                  上架
                </Tag>
                {formatDateTime(pub)}
              </div>
            )}
            {unpub && (
              <div>
                <Tag color="orange" style={{ fontSize: 11 }}>
                  下架
                </Tag>
                {formatDateTime(unpub)}
              </div>
            )}
          </div>
        );
      },
    },
    {
      title: "浏览",
      dataIndex: "view_count",
      key: "view_count",
      width: 80,
      align: "center",
      render: (v) => formatNumber(v),
    },
    {
      title: "献花",
      dataIndex: "flower_count",
      key: "flower_count",
      width: 80,
      align: "center",
      render: (v) => formatNumber(v),
    },
    {
      title: "留言",
      dataIndex: "comment_count",
      key: "comment_count",
      width: 80,
      align: "center",
      render: (v) => formatNumber(v),
    },
    {
      title: "排序",
      dataIndex: "sort_order",
      key: "sort_order",
      width: 70,
      align: "center",
      render: (v) => v || 0,
    },
    {
      title: "发布",
      key: "status",
      width: 90,
      align: "center",
      render: (_, record) => (
        <Switch
          checked={record.status === "published"}
          onChange={(checked) => handleStatusChange(record.id, checked)}
          checkedChildren={<CheckCircleOutlined />}
          unCheckedChildren={<CloseCircleOutlined />}
        />
      ),
    },
    {
      title: "操作",
      key: "actions",
      width: 220,
      fixed: "right",
      align: "center",
      render: (_, record) => (
        <Space size={2} wrap>
          <Button
            size="small"
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
          >
            编辑
          </Button>
          <Button
            size="small"
            type="link"
            icon={<HistoryOutlined />}
            onClick={() => openVersionDrawer(record)}
          >
            版本
          </Button>
          <Popconfirm
            title="确定删除这个章节吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button size="small" type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 16,
        }}
      >
        <Text strong style={{ fontSize: 16 }}>
          章节管理
        </Text>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增章节
        </Button>
      </div>

      <Table
        rowKey="id"
        loading={loading}
        dataSource={data}
        columns={columns}
        scroll={{ x: 1220 }}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (total) => `共 ${total} 个章节`,
        }}
      />

      <Modal
        title={editingItem ? "编辑章节" : "新增章节"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        destroyOnClose
        width={920}
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="storylineId"
                label="所属故事线"
                rules={[{ required: true, message: "请选择故事线" }]}
              >
                <Select placeholder="请选择故事线">
                  {storylines.map((sl) => (
                    <Option key={sl.id} value={sl.id}>
                      {sl.title}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="date"
                label="日期"
                rules={[{ required: true, message: "请输入日期" }]}
              >
                <Input placeholder="如：1936-10-24" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="status" label="状态">
                <Select>
                  <Option value="draft">草稿</Option>
                  <Option value="published">发布</Option>
                  <Option value="archived">归档</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="title"
            label="标题"
            rules={[{ required: true, message: "请输入标题" }]}
          >
            <Input placeholder="请输入章节标题" maxLength={100} />
          </Form.Item>
          <Form.Item
            name="content"
            label="正文内容（富文本）"
            rules={[{ required: true, message: "请输入内容" }]}
          >
            <RichTextEditor
              artifacts={artifacts}
              figures={figures}
              onUpload={uploadImage}
            />
          </Form.Item>

          <Form.Item label="顶部轮播图片（可选，正文插图请在富文本中插入）">
            <Space.Compact style={{ width: "100%", marginBottom: 8 }}>
              <Input
                placeholder="输入图片URL"
                value={newImageUrl}
                onChange={(e) => setNewImageUrl(e.target.value)}
                onPressEnter={addImage}
              />
              <Button icon={<PlusOutlined />} onClick={addImage}>
                添加
              </Button>
              <Button
                icon={<UploadOutlined />}
                onClick={() =>
                  document.getElementById("chapter-img-upload").click()
                }
              >
                上传
              </Button>
              <input
                id="chapter-img-upload"
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleImageUpload}
              />
            </Space.Compact>
            {imageList.length > 0 && (
              <List
                size="small"
                dataSource={imageList}
                locale={{ emptyText: "暂无图片" }}
                renderItem={(item, index) => (
                  <List.Item
                    actions={[
                      <Button
                        type="link"
                        danger
                        size="small"
                        onClick={() => removeImage(index)}
                      >
                        删除
                      </Button>,
                    ]}
                  >
                    <Image
                      src={item}
                      width={40}
                      height={40}
                      style={{ objectFit: "cover", borderRadius: 4 }}
                      preview={false}
                    />
                    <Text ellipsis style={{ marginLeft: 12, flex: 1 }}>
                      {item}
                    </Text>
                  </List.Item>
                )}
              />
            )}
          </Form.Item>

          <Form.Item name="videoUrl" label="视频链接">
            <Input placeholder="请输入视频URL（可选）" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="artifacts" label="关联文物">
                <Select
                  mode="multiple"
                  placeholder="选择关联文物"
                  optionFilterProp="children"
                  showSearch
                >
                  {artifacts.map((a) => (
                    <Option key={a.id} value={a.id}>
                      {a.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="figures" label="关联人物">
                <Select
                  mode="multiple"
                  placeholder="选择关联人物"
                  optionFilterProp="children"
                  showSearch
                >
                  {figures.map((f) => (
                    <Option key={f.id} value={f.id}>
                      {f.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="publishAt"
                label={
                  <span>
                    <ScheduleOutlined /> 定时上架
                  </span>
                }
                tooltip="到点后自动上架；留空则不自动上架"
                getValueProps={(v) => ({ value: v ? dayjs(v) : null })}
                getValueFromEvent={(v) => (v ? toBackendDateTime(v) : null)}
              >
                <DatePicker
                  showTime
                  style={{ width: "100%" }}
                  placeholder="选择上架时间"
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="unpublishAt"
                label={
                  <span>
                    <ScheduleOutlined /> 定时下架
                  </span>
                }
                tooltip="到点后自动下架为草稿；留空则不自动下架"
                getValueProps={(v) => ({ value: v ? dayjs(v) : null })}
                getValueFromEvent={(v) => (v ? toBackendDateTime(v) : null)}
              >
                <DatePicker
                  showTime
                  style={{ width: "100%" }}
                  placeholder="选择下架时间"
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="sortOrder" label="排序">
                <Input type="number" defaultValue={0} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="editorNote" label="版本备注">
                <Input placeholder="如：补充史料、修正错字" maxLength={100} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item style={{ margin: 0, textAlign: "right" }}>
            <Space>
              <Button onClick={() => setModalOpen(false)}>取消</Button>
              <Button type="primary" htmlType="submit" loading={saving}>
                保存（自动留版本）
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title={
          <Space>
            <HistoryOutlined />
            <span>版本历史 · {versionChapter?.title}</span>
          </Space>
        }
        open={versionDrawerOpen}
        onClose={() => setVersionDrawerOpen(false)}
        width={680}
      >
        {versionsLoading ? (
          <div style={{ textAlign: "center", padding: 60 }}>
            <Spin />
          </div>
        ) : versions.length === 0 ? (
          <Empty description="暂无历史版本" />
        ) : (
          <List
            dataSource={versions}
            renderItem={(item) => (
              <List.Item
                actions={[
                  <Button
                    size="small"
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => handleViewVersion(item.id)}
                  >
                    查看
                  </Button>,
                  <Button
                    size="small"
                    type="link"
                    icon={<DiffOutlined />}
                    onClick={() => handleCompareVersion(item.id)}
                  >
                    对比当前
                  </Button>,
                  <Popconfirm
                    title={`确定回退到版本 v${item.version_no} 吗？将生成一个新版本。`}
                    onConfirm={() => handleRollback(item.id, item.version_no)}
                    okText="回退"
                    cancelText="取消"
                  >
                    <Button size="small" type="link" icon={<RetweetOutlined />}>
                      回退
                    </Button>
                  </Popconfirm>,
                  <Popconfirm
                    title="确定删除此版本快照吗？"
                    onConfirm={() => handleDeleteVersion(item.id)}
                    okText="删除"
                    cancelText="取消"
                  >
                    <Button
                      size="small"
                      type="link"
                      danger
                      icon={<DeleteOutlined />}
                    >
                      删除
                    </Button>
                  </Popconfirm>,
                ]}
              >
                <List.Item.Meta
                  title={
                    <Space>
                      <Tag color="purple">v{item.version_no}</Tag>
                      <Text strong>{item.editor_note || "无备注"}</Text>
                    </Space>
                  }
                  description={
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {formatDateTime(item.created_at)} · {item.created_by}
                    </Text>
                  }
                />
              </List.Item>
            )}
          />
        )}
      </Drawer>

      <Modal
        title={viewVersion ? `版本 v${viewVersion.version_no} 详情` : ""}
        open={!!viewVersion}
        onCancel={() => setViewVersion(null)}
        footer={null}
        width={760}
      >
        {viewVersion && (
          <div>
            <Paragraph type="secondary" style={{ fontSize: 13 }}>
              备注：{viewVersion.editor_note || "无"} ·{" "}
              {formatDateTime(viewVersion.created_at)}
            </Paragraph>
            <Divider style={{ margin: "12px 0" }} />
            <div
              className="rich-preview"
              dangerouslySetInnerHTML={{
                __html: viewVersion.content || "<p>（空内容）</p>",
              }}
              style={{ lineHeight: 1.8, fontSize: 15 }}
            />
          </div>
        )}
      </Modal>

      <Modal
        title={
          compareVersion
            ? `版本 v${compareVersion.version_no} 与当前内容对比`
            : ""
        }
        open={!!compareVersion}
        onCancel={() => setCompareVersion(null)}
        footer={null}
        width={760}
      >
        {compareVersion && (
          <div>
            <Paragraph type="secondary" style={{ fontSize: 13 }}>
              左侧为<strong>当前</strong>正文，右侧为
              <strong>版本 v{compareVersion.version_no}</strong>
              正文（纯文本逐行对比）。
            </Paragraph>
            <div
              style={{
                fontFamily: "monospace",
                fontSize: 13,
                background: "#fafafa",
                border: "1px solid #f0f0f0",
                borderRadius: 6,
                padding: 12,
                maxHeight: 460,
                overflow: "auto",
              }}
            >
              {diff.length === 0 ? (
                <Text type="secondary">无差异</Text>
              ) : (
                diff.map((line, idx) => {
                  const bg =
                    line.type === "add"
                      ? "#f6ffed"
                      : line.type === "del"
                        ? "#fff1f0"
                        : "transparent";
                  const color =
                    line.type === "add"
                      ? "#389e0d"
                      : line.type === "del"
                        ? "#cf1322"
                        : "#666";
                  const mark =
                    line.type === "add"
                      ? "+ "
                      : line.type === "del"
                        ? "- "
                        : "  ";
                  return (
                    <div
                      key={idx}
                      style={{
                        background: bg,
                        color,
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-all",
                      }}
                    >
                      {mark}
                      {line.text || "（空行）"}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </Modal>

      <style>{`
        .rich-preview img { max-width: 100%; border-radius: 8px; }
        .rich-preview h2 { font-size: 22px; margin: 12px 0 8px; }
        .rich-preview h3 { font-size: 18px; margin: 10px 0 6px; }
        .rich-preview blockquote {
          border-left: 4px solid #c41e3a;
          padding-left: 12px;
          color: #666;
          margin: 8px 0;
        }
        .rich-preview .rich-link {
          color: #c41e3a;
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}

export default ChapterManage;
