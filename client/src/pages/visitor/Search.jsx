import React, { useState, useEffect, useCallback } from "react";
import {
  Row,
  Col,
  Card,
  Button,
  Typography,
  Tag,
  Empty,
  Spin,
  message,
  Input,
  Select,
  Radio,
  Space,
  Divider,
} from "antd";
import {
  SearchOutlined,
  EyeOutlined,
  PlayCircleOutlined,
  RightOutlined,
  TagsOutlined,
  FileTextOutlined,
  FolderOutlined,
} from "@ant-design/icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import { personalApi } from "../../api/index.js";
import { formatNumber } from "../../utils/helpers.js";

const { Title, Paragraph, Text } = Typography;
const { Search } = Input;

const YEARS = ["1936", "1937", "1938"];

function SearchPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [keyword, setKeyword] = useState(searchParams.get("keyword") || "");
  const [type, setType] = useState("all");
  const [theme, setTheme] = useState("");
  const [startYear, setStartYear] = useState("");
  const [endYear, setEndYear] = useState("");
  const [themes, setThemes] = useState([]);
  const [results, setResults] = useState({
    storylines: [],
    chapters: [],
    total: 0,
  });
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    personalApi
      .getThemes()
      .then(setThemes)
      .catch(() => {});
  }, []);

  const doSearch = useCallback(
    (overrides = {}) => {
      const params = {
        keyword: overrides.keyword !== undefined ? overrides.keyword : keyword,
        type: overrides.type !== undefined ? overrides.type : type,
        theme: overrides.theme !== undefined ? overrides.theme : theme,
        startDate:
          overrides.startYear !== undefined ? overrides.startYear : startYear,
        endDate: overrides.endYear !== undefined ? overrides.endYear : endYear,
      };

      const query = {};
      if (params.keyword) query.keyword = params.keyword;
      if (params.type && params.type !== "all") query.type = params.type;
      if (params.theme) query.theme = params.theme;
      if (params.startDate) query.startDate = params.startDate;
      if (params.endDate) query.endDate = params.endDate + "-12-31";
      setSearchParams(query, { replace: true });

      setLoading(true);
      setSearched(true);
      personalApi
        .search(query)
        .then((data) => setResults(data))
        .catch((err) => message.error(err.message))
        .finally(() => setLoading(false));
    },
    [keyword, type, theme, startYear, endYear, setSearchParams],
  );

  useEffect(() => {
    const kw = searchParams.get("keyword");
    if (kw) {
      setKeyword(kw);
      doSearch({ keyword: kw });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetFilters = () => {
    setKeyword("");
    setType("all");
    setTheme("");
    setStartYear("");
    setEndYear("");
    setResults({ storylines: [], chapters: [], total: 0 });
    setSearched(false);
    setSearchParams({}, { replace: true });
  };

  return (
    <div>
      <div
        style={{
          background: "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
          color: "#fff",
          padding: "60px 24px",
          textAlign: "center",
        }}
      >
        <SearchOutlined style={{ fontSize: 48, marginBottom: 16 }} />
        <Title level={2} style={{ color: "#fff", marginBottom: 8 }}>
          检索中心
        </Title>
        <Paragraph
          style={{ color: "rgba(255,255,255,0.8)", fontSize: 16, margin: 0 }}
        >
          按关键词、主题、时间段检索故事线与章节
        </Paragraph>
      </div>

      <div style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 24px" }}>
        <Card style={{ marginBottom: 24, borderRadius: 12, border: "none" }}>
          <Search
            placeholder="输入关键词，如：高台、董振堂、西渡黄河..."
            allowClear
            enterButton={
              <Button
                type="primary"
                icon={<SearchOutlined />}
                style={{
                  background:
                    "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                  border: "none",
                }}
              >
                检索
              </Button>
            }
            size="large"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onSearch={(value) => doSearch({ keyword: value })}
            style={{ marginBottom: 20 }}
          />

          <Row gutter={[16, 16]} align="middle">
            <Col xs={24} sm={12} md={6}>
              <Text type="secondary" style={{ fontSize: 13 }}>
                类型
              </Text>
              <Radio.Group
                value={type}
                onChange={(e) => setType(e.target.value)}
                style={{ marginTop: 4, width: "100%" }}
                buttonStyle="solid"
              >
                <Radio.Button value="all">全部</Radio.Button>
                <Radio.Button value="storyline">故事线</Radio.Button>
                <Radio.Button value="chapter">章节</Radio.Button>
              </Radio.Group>
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Text type="secondary" style={{ fontSize: 13 }}>
                主题标签
              </Text>
              <Select
                value={theme || undefined}
                placeholder="选择主题"
                allowClear
                style={{ marginTop: 4, width: "100%" }}
                onChange={(value) => setTheme(value || "")}
                suffixIcon={<TagsOutlined />}
                options={themes.map((t) => ({
                  label: `${t.tag} (${t.count})`,
                  value: t.tag,
                }))}
              />
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Text type="secondary" style={{ fontSize: 13 }}>
                起始年份
              </Text>
              <Select
                value={startYear || undefined}
                placeholder="不限"
                allowClear
                style={{ marginTop: 4, width: "100%" }}
                onChange={(value) => setStartYear(value || "")}
                options={YEARS.map((y) => ({ label: y, value: y }))}
              />
            </Col>
            <Col xs={24} sm={12} md={6}>
              <Text type="secondary" style={{ fontSize: 13 }}>
                结束年份
              </Text>
              <Select
                value={endYear || undefined}
                placeholder="不限"
                allowClear
                style={{ marginTop: 4, width: "100%" }}
                onChange={(value) => setEndYear(value || "")}
                options={YEARS.map((y) => ({ label: y, value: y }))}
              />
            </Col>
          </Row>

          <div
            style={{
              marginTop: 16,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <Space wrap>
              {themes.slice(0, 8).map((t) => (
                <Tag
                  key={t.tag}
                  style={{ cursor: "pointer" }}
                  color={theme === t.tag ? "#c41e3a" : "default"}
                  onClick={() => {
                    setTheme(t.tag);
                    doSearch({ theme: t.tag });
                  }}
                >
                  {t.tag}
                </Tag>
              ))}
            </Space>
            <Space>
              <Button onClick={resetFilters}>重置</Button>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => doSearch()}
                style={{
                  background:
                    "linear-gradient(135deg, #c41e3a 0%, #8b0000 100%)",
                  border: "none",
                }}
              >
                检索
              </Button>
            </Space>
          </div>
        </Card>

        {loading ? (
          <div
            style={{ display: "flex", justifyContent: "center", padding: 80 }}
          >
            <Spin size="large" />
          </div>
        ) : searched ? (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Title level={4} style={{ display: "inline" }}>
                检索结果
              </Title>
              <Tag
                color="#c41e3a"
                style={{ marginLeft: 12, fontSize: 14, padding: "2px 12px" }}
              >
                共 {results.total} 条
              </Tag>
            </div>

            {results.total === 0 ? (
              <Empty
                description="未找到匹配结果，请尝试调整检索条件"
                style={{ padding: 60 }}
              />
            ) : (
              <>
                {results.storylines.length > 0 && (
                  <div style={{ marginBottom: 32 }}>
                    <Divider orientation="left">
                      <FolderOutlined style={{ marginRight: 8 }} />
                      故事线（{results.storylines.length}）
                    </Divider>
                    <Row gutter={[16, 16]}>
                      {results.storylines.map((sl) => (
                        <Col xs={24} sm={12} md={8} key={sl.id}>
                          <Card
                            hoverable
                            size="small"
                            style={{ borderRadius: 10 }}
                            onClick={() => navigate(`/storyline/${sl.id}`)}
                          >
                            <Title level={5} style={{ marginBottom: 4 }}>
                              {sl.title}
                            </Title>
                            <Paragraph
                              ellipsis={{ rows: 2 }}
                              style={{
                                color: "#888",
                                fontSize: 13,
                                marginBottom: 8,
                              }}
                            >
                              {sl.description || "暂无描述"}
                            </Paragraph>
                            <Space size={[4, 4]} wrap>
                              <Tag color="blue">
                                {sl.chapter_count || 0} 章节
                              </Tag>
                              {sl.tags &&
                                sl.tags
                                  .split(",")
                                  .slice(0, 3)
                                  .map((t) => (
                                    <Tag key={t} color="default">
                                      {t.trim()}
                                    </Tag>
                                  ))}
                            </Space>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  </div>
                )}

                {results.chapters.length > 0 && (
                  <div>
                    <Divider orientation="left">
                      <FileTextOutlined style={{ marginRight: 8 }} />
                      章节（{results.chapters.length}）
                    </Divider>
                    <Row gutter={[16, 16]}>
                      {results.chapters.map((c) => (
                        <Col xs={24} sm={12} key={c.id}>
                          <Card
                            hoverable
                            size="small"
                            style={{ borderRadius: 10 }}
                            onClick={() => navigate(`/chapter/${c.id}`)}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                              }}
                            >
                              <div style={{ flex: 1 }}>
                                <Title level={5} style={{ marginBottom: 4 }}>
                                  {c.title}
                                </Title>
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  {c.storyline_title} · {c.date}
                                </Text>
                              </div>
                              <Tag color="orange" style={{ flexShrink: 0 }}>
                                <EyeOutlined />{" "}
                                {formatNumber(c.view_count || 0)}
                              </Tag>
                            </div>
                            <Paragraph
                              ellipsis={{ rows: 2 }}
                              style={{
                                color: "#888",
                                fontSize: 13,
                                marginTop: 8,
                                marginBottom: 0,
                              }}
                            >
                              {c.content || "暂无内容预览"}
                            </Paragraph>
                            {c.tags && (
                              <Space
                                size={[4, 4]}
                                wrap
                                style={{ marginTop: 8 }}
                              >
                                {c.tags
                                  .split(",")
                                  .slice(0, 4)
                                  .map((t) => (
                                    <Tag key={t} color="default">
                                      {t.trim()}
                                    </Tag>
                                  ))}
                              </Space>
                            )}
                            <div
                              style={{
                                marginTop: 8,
                                textAlign: "right",
                              }}
                            >
                              <Button
                                type="link"
                                size="small"
                                icon={<PlayCircleOutlined />}
                              >
                                阅读 <RightOutlined />
                              </Button>
                            </div>
                          </Card>
                        </Col>
                      ))}
                    </Row>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <Card style={{ borderRadius: 12, border: "none" }}>
            <Empty
              description="请输入关键词或选择筛选条件开始检索"
              style={{ padding: 60 }}
            />
            {themes.length > 0 && (
              <div style={{ textAlign: "center", marginTop: 16 }}>
                <Text type="secondary">热门主题：</Text>
                <Space wrap style={{ marginTop: 8, justifyContent: "center" }}>
                  {themes.slice(0, 10).map((t) => (
                    <Tag
                      key={t.tag}
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setTheme(t.tag);
                        doSearch({ theme: t.tag, keyword: "" });
                      }}
                    >
                      {t.tag} ({t.count})
                    </Tag>
                  ))}
                </Space>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

export default SearchPage;
